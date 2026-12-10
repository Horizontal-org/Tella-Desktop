import {
  ToolbarContainer,
  ToolbarActions,
  // ExportButton,
  // DeleteButton,
  ToolbarButton,
  ExportIcon,
  DeleteIcon,
} from '../../styles/TableStyles';

interface FolderListToolbarProps {
  selectedFolders: Set<number>;
  handleExportClick: () => void;
  handleDeleteClick: () => void;
  handleCreateClick: () => void
}

export function FolderListToolbar({
  selectedFolders,
  handleExportClick,
  handleDeleteClick,
  handleCreateClick
}: FolderListToolbarProps) {
  return (
    <>
      <ToolbarContainer $isVisible={true}>
        <ToolbarActions>
          {selectedFolders.size > 0 ? (
            <>
              <ToolbarButton onClick={handleExportClick}>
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