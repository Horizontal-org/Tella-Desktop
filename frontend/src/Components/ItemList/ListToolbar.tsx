import {
  ToolbarContainer,
  ToolbarActions,
  // ExportButton,
  // DeleteButton,
  ToolbarButton,
  ExportIcon,
  DeleteIcon,
  ExportFileIcon,
} from '../../styles/TableStyles';

interface FolderListToolbarProps {
  selectedItems: Set<number>;
  handleExportClick: () => void;
  handleExportZipClick: () => void;
  handleDeleteClick: () => void;
  handleCreateClick: () => void;
  handleMoveClick: () => void
}

export function ListToolbar({
  selectedItems,
  handleExportClick,
  handleExportZipClick,
  handleDeleteClick,
  handleCreateClick,
  handleMoveClick
}: FolderListToolbarProps) {
  return (
    <>
      <ToolbarContainer $isVisible={true}>
        <ToolbarActions>
          {selectedItems.size > 0 ? (
            <>
              {selectedItems.size === 1 && (
                <>
                  <ToolbarButton onClick={handleExportClick}>
                    <ExportFileIcon />
                    EXPORT
                  </ToolbarButton>
                  <ToolbarButton onClick={handleMoveClick}>
                    MOVE
                  </ToolbarButton>
                </>
              )}
              <ToolbarButton onClick={handleExportZipClick}>
                <ExportIcon />
                EXPORT AS ZIP
              </ToolbarButton>
              <ToolbarButton onClick={handleDeleteClick}>
                <DeleteIcon />
                DELETE
              </ToolbarButton>
            </>
          ) : (
            <ToolbarButton onClick={handleCreateClick}>
              CREATE FOLDER
            </ToolbarButton>
          )}
        </ToolbarActions>
      </ToolbarContainer>
    </>
  )
}