package app

import (
	"context"
	"database/sql"
	"errors"
	"fmt"

	"Tella-Desktop/backend/core/database"
	"Tella-Desktop/backend/core/modules/auth"
	"Tella-Desktop/backend/core/modules/filestore"
	"Tella-Desktop/backend/core/modules/registration"
	"Tella-Desktop/backend/core/modules/server"
	"Tella-Desktop/backend/core/modules/transfer"
	"Tella-Desktop/backend/utils/authutils"
	"Tella-Desktop/backend/utils/config"
	"Tella-Desktop/backend/utils/devlog"
	"Tella-Desktop/backend/utils/network"
	"Tella-Desktop/backend/utils/nonces"

	"github.com/wailsapp/wails/v2/pkg/runtime"
)

// App struct
type App struct {
	ctx                 context.Context
	db                  *database.DB
	nonceManager        *nonces.NonceManager
	authService         auth.Service
	registrationService registration.Service
	registrationHandler *registration.Handler
	transferService     transfer.Service
	serverService       server.Service
	fileService         filestore.Service
	defaultFolderID     int64
}

var log = devlog.Logger("app")

// Auth related methods to expose to frontend
func (a *App) IsFirstTimeSetup() bool {
	return a.authService.IsFirstTimeSetup()
}

func (a *App) IsDevelopment() bool {
	return devlog.IsDevelop()
}

// TODO cblgh(2026-02-12): authService.CreatePassword currently unlocks the database. should it?
func (a *App) CreatePassword(password string) error {
	err := a.authService.CreatePassword(password)
	if err != nil {
		return err
	}

	if err := a.initializeServices(); err != nil {
		log("Failed to initialize database during setup: %s", err)
		return err
	}

	log("Database created and encrypted successfully")
	return nil
}

func (a *App) GetDefaultPort() int {
	conf := config.ReadConfig()
	return conf.Port
}

func (a *App) VerifyPassword(password string) error {
	err := a.authService.DecryptDatabaseKey(password)

	if err != nil {
		return err
	}

	// Initialize database after successful password verification
	if a.db == nil {
		if err := a.initializeServices(); err != nil {
			log("Failed to initialize database after login: %s", err)
			return err
		}
	}

	return nil
}

// NewApp creates a new App application struct
func NewApp() *App {
	return &App{}
}

func (a *App) Startup(ctx context.Context) {
	a.ctx = ctx

	// Initialize auth service first
	a.authService = auth.NewService(ctx)
	if err := a.authService.Initialize(ctx); err != nil {
		runtime.LogFatalf(ctx, "Failed to initialize auth service: %v", err)
		return
	}
	a.nonceManager = nonces.NewNonceManager()
}

var errRegistrationNotInit = errors.New("registration handler not initialized")

func (a *App) ConfirmRegistration() error {
	if a.registrationHandler == nil {
		return errRegistrationNotInit
	}
	return a.registrationHandler.ConfirmRegistration()
}

// called as part of manual connection, when the receiver has confirmed the "receiver cert hash verification" by
// pressing button "confirm and continue"
func (a *App) ManualConfirmationReceiverForReceiver() error {
	if a.registrationHandler == nil {
		return errRegistrationNotInit
	}
	return a.registrationHandler.SendPingResponse()
}

func (a *App) RejectRegistration() error {
	if a.registrationHandler == nil {
		return errRegistrationNotInit
	}
	return a.registrationHandler.RejectRegistration()
}

// Helper method to initialize the database with encryption
func (a *App) initializeServices() error {
	a.registrationService = registration.NewService(a.ctx)
	a.registrationHandler = registration.NewHandler(a.registrationService, a.ctx)

	// Get database key from auth service
	dbKey, err := a.authService.GetDBKey()
	if err != nil {
		return err
	}

	// Initialize database with encryption key
	dbPath := authutils.GetDatabasePath()
	db, err := database.Initialize(dbPath, dbKey)
	if err != nil {
		return err
	}

	a.db = db
	log("Database initialized successfully with encryption")

	// Create default folder for uploads if it doesn't exist
	defaultFolder, err := a.ensureDefaultFolder(db.DB)
	if err != nil {
		log("Failed to create default folder: %s", err)
		return err
	}
	a.defaultFolderID = defaultFolder

	// Initialize filestore service with database and encryption key
	a.fileService = filestore.NewService(a.ctx, db.DB, dbKey)
	log("File storage service initialized")

	// we pass the transfer service two functions from registration in:
	// 1. registration.SessionIsValid, in order to check if an incoming session ID matches what was saved during the register step
	// 2. registration.ForgetSession, which mitigates memory leaks by being called as part of the transfer service's
	//    session management cleanup
	a.transferService = transfer.NewService(a.ctx, a.fileService, db.DB, a.registrationService.SessionIsValid, a.registrationService.ForgetSession)
	log("Transfer service initialized")

	// Re-initialize transfer and server services with filestore service
	a.serverService = server.NewService(
		a.ctx,
		a.registrationService,
		a.registrationHandler,
		a.transferService,
		a.fileService,
		a.defaultFolderID,
		a.nonceManager,
	)
	return nil
}

// Create the default folder for storing files if it doesn't exist
func (a *App) ensureDefaultFolder(db *sql.DB) (int64, error) {
	// Check if default folder exists
	var folderId int64
	err := db.QueryRow("SELECT id FROM folders WHERE name = 'Received Files' AND parent_id IS NULL").Scan(&folderId)
	if err != nil {
		if err == sql.ErrNoRows {
			// Create default folder
			result, err := db.Exec(
				"INSERT INTO folders (name, parent_id, created_at, updated_at) VALUES (?, NULL, datetime('now'), datetime('now'))",
				"Received Files",
			)
			if err != nil {
				return 0, err
			}
			return result.LastInsertId()
		}
		return 0, err
	}
	return folderId, nil
}

func (a *App) Shutdown(ctx context.Context) {
	if a.db != nil {
		a.db.Close()
	}
}

func (a *App) StartServer(port int) error {
	return a.serverService.Start(port)
}

func (a *App) StopServer() error {
	return a.serverService.Stop(a.ctx)
}

func (a *App) IsServerRunning() bool {
	return a.serverService.IsRunning()
}

func (a *App) GetServerPIN() string {
	if !a.serverService.IsRunning() {
		return ""
	}
	return a.serverService.GetPIN()
}

// network functions
func (a *App) GetLocalIPs() ([]string, error) {
	return network.GetLocalIPs()
}

// Filestore functions

var errFileServiceNotInit = errors.New("file service not initialized")

func (a *App) GetStoredFolders(onlyRoot bool) ([]filestore.FolderInfo, error) {
	if a.fileService == nil {
		return nil, errFileServiceNotInit
	}
	return a.fileService.GetStoredFolders(onlyRoot)
}

func (a *App) GetFilteredFoldersInfo(name string, parentID *int64) ([]filestore.FolderInfo, error) {
	if a.fileService == nil {
		return nil, errFileServiceNotInit
	}

	return a.fileService.GetFilteredFoldersInfo(name, parentID)
}

func (a *App) GetFilesInFolder(folderID int64) (*filestore.FilesInFolderResponse, error) {
	if a.fileService == nil {
		return nil, errFileServiceNotInit
	}
	return a.fileService.GetFilesInFolder(folderID)
}

func (a *App) ExportFiles(ids []int64) ([]string, error) {
	if a.fileService == nil {
		return nil, errFileServiceNotInit
	}
	return a.fileService.ExportFiles(ids)
}

func (a *App) ExportZipFolders(folderIDs []int64, selectedFileIDs []int64) ([]string, error) {
	if a.fileService == nil {
		return nil, errFileServiceNotInit
	}
	return a.fileService.ExportZipFolders(folderIDs, selectedFileIDs)
}

func (a *App) DeleteFiles(ids []int64) error {
	if a.fileService == nil {
		log("file service not initialized")
		return errFileServiceNotInit
	}

	err := a.fileService.DeleteFiles(ids)
	if err != nil {
		log("DeleteFiles failed: %v", err)
		return err
	}

	log("DeleteFiles completed successfully")
	return nil
}

func (a *App) DeleteFolders(folderIDs []int64) error {
	if a.fileService == nil {
		return errFileServiceNotInit
	}
	return a.fileService.DeleteFolders(folderIDs)
}

func (a *App) CreateFolder(name string, parentId *int64) error {
	if a.fileService == nil {
		return errFileServiceNotInit
	}
	return a.fileService.CreateFolder(name, parentId)
}

// upload functions
func (a *App) AcceptTransfer(sessionID string) error {
	if a.transferService == nil {
		return fmt.Errorf("transfer service not initialized")
	}
	return a.transferService.AcceptTransfer(sessionID)
}

func (a *App) RejectTransfer(sessionID string) error {
	if a.transferService == nil {
		return fmt.Errorf("transfer service not initialized")
	}
	return a.transferService.RejectTransfer(sessionID)
}

// called when a transfer is either stopped by the receipient or when it has reached a state of being finished (no
// pending files)
func (a *App) StopTransfer(sessionID string) error {
	if a.transferService == nil {
		return fmt.Errorf("transfer service not initialized")
	}
	a.transferService.StopTransfer(sessionID)
	return nil
}

// LockApp locks the application by closing database and clearing auth state
func (a *App) LockApp() error {
	// Stop the server if it's running
	if a.serverService != nil && a.serverService.IsRunning() {
		if err := a.serverService.Stop(a.ctx); err != nil {
			log("Failed to stop server during lock: %s", err)
		}
	}

	// Close database connection
	if a.db != nil {
		a.db.Close()
		a.db = nil
		log("Database connection closed for lock")
	}

	// call lock on services with long-running goroutines for clearing memory to release any long-lived references &&
	// clear held memory
	a.transferService.Lock()
	a.registrationService.Lock()
	// Clear services that depend on database
	a.fileService = nil
	a.transferService = nil
	a.serverService = nil
	a.defaultFolderID = 0

	// Clear auth state
	if a.authService != nil {
		a.authService.ClearSession()
	}

	log("Application locked successfully")
	return nil
}
