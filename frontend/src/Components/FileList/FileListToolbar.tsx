import {
  ToolbarContainer,
  ToolbarActions,
  ToolbarButton,
  ExportIcon,
  DeleteIcon,
  ExportFileIcon,
} from '../../styles/TableStyles';

interface FileListToolbarProps {
  selectedFiles: Set<number>;
  handleExportClick: () => void;
  handleExportZipClick: () => void;
  handleDeleteClick: () => void;
}

export function FileListToolbar({
  selectedFiles,
  handleExportClick,
  handleDeleteClick,
  handleExportZipClick
}: FileListToolbarProps) {
  return (
    <>
      <ToolbarContainer $isVisible={selectedFiles.size > 0}>
        <ToolbarActions>
          <ToolbarButton onClick={handleExportClick}>
            <ExportFileIcon />
            EXPORT
          </ToolbarButton>
          {selectedFiles.size > 1 && (
            <ToolbarButton onClick={handleExportZipClick}>
              <ExportIcon />
              EXPORT AS ZIP
            </ToolbarButton>
          )}
          <ToolbarButton onClick={handleDeleteClick}>
            <DeleteIcon />
            DELETE
          </ToolbarButton>
        </ToolbarActions>
      </ToolbarContainer>
    </>
  )
}