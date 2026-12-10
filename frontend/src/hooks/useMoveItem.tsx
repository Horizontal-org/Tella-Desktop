import { useEffect, useState } from "react"
import { Dialog } from "../Components/Dialog/Dialog";
import { GetStoredFolders } from "../../wailsjs/go/app/App";
import { FolderInfo } from "../types/folder";
import styled from "styled-components";
import ChevronIcon from '../assets/images/icons/Chevron'

interface Tree {
  [index: number]: TreeFolder
}

interface TreeFolder {
  name: string;
  id: number;
  child: TreeFolder | null
}

const getChild = (parentId: number, folders: FolderInfo[]) => {
  const childTree: any = {}
  folders.filter(f => f.parentId === parentId).forEach((f) => {
    childTree[f.id] = {
      name: f.name,
      id: f.id,
      child: getChild(f.id, folders)
    }
  })
  return Object.keys(childTree).length === 0 ? null : childTree
}

const makeTree = (folders: FolderInfo[]) => {
  if (!folders || folders.length === 0) {
    return {}
  }

  const tree: Tree = {}

  folders.forEach((f) => {
    if (!f.parentId) {
      tree[f.id] = {
        name: f.name,
        id: f.id,
        child: getChild(f.id, folders)
      } as TreeFolder
    }
  })

  console.log("🚀 ~ makeTree ~ tree:", tree)

  return tree
}

export function useMoveItem(currentFolderId: number | null) {
  const [moveItemDialogOpen, handleMoveItemDialog] = useState(false);
  const [error, setError] = useState(null)
  const [folderTree, setFolderTree] = useState<Tree>({});
  const [treeOpen, setTreeOpen] = useState<any>({})
  const [selected, setSelected] = useState<number>(0)

  useEffect(() => {
    const fetchFolders = async () => {
      try {
        setError(null);
        const foldersData = await GetStoredFolders(false);

        setFolderTree(makeTree(foldersData));
      } catch (err) {
        console.error('Failed to fetch folders:', err);
      }
    }

    if (moveItemDialogOpen) {
      fetchFolders()
    }
  }, [moveItemDialogOpen])

  const getTreeLayer = (node: TreeFolder) => {
    let childs: any[] = []
    const child = node.child
    console.log("🚀 ~ getTreeLayer ~ child:", child, !!(child))
    if (child) {
      childs = Object.values(child).map(getTreeLayer)
    }

    return (
      <TreeListItem
        key={node.id}
      >
        <TreeItemName
          $selected={selected === node.id}
          onClick={() => {
            if (child) {
              setTreeOpen({
                ...treeOpen,
                [node.id]: !treeOpen[node.id]
              })
            }
            setSelected(node.id)
          }}
        >
          <StyledChevronIcon
            $open={!treeOpen[node.id]}
            $show={!!(child)}
          >
            <ChevronIcon />
          </StyledChevronIcon>
          <span>{node.name}</span>
        </TreeItemName>
        {!!(child) && treeOpen[node.id] && (
          <TreeChild>
            {childs}
          </TreeChild>
        )}

        {selected === node.id && (
          <SelectedTag>selected</SelectedTag>
        )}
      </TreeListItem>
    )
  }

  const moveItemDialog = (
    <Dialog
      isOpen={moveItemDialogOpen}
      onClose={() => { handleMoveItemDialog(false) }}
      onConfirm={() => {
        console.log('confirm')
      }}
      confirmButtonText="Move"
      title={'Move item'}
    >
      <p>
        All folders
      </p>

      <List>
        {Object.keys(folderTree).map((ft: string) => {
          return getTreeLayer(folderTree[parseInt(ft)])
        })}
      </List>
    </Dialog>
  )

  return {
    moveItemDialog,
    handleMoveItemDialog
  }
}

const TreeChild = styled.div`
  margin-left: 12px;
`

const TreeListItem = styled.div`
  position: relative;
`

const List = styled.div`
  max-height: 400px;
  padding: 12px;
  overflow-y: scroll;
  border-radius:  ${({ theme }) => theme.borderRadius.default};
  border: 1px solid #065485;
`

const TreeItemName = styled.div<{
  $selected: boolean
}>`
  display: flex;
  align-items: center;
  gap: 12px;
  cursor: pointer;
  padding: 8px;
  margin: 2px 0;
  color: #404040;
  border-radius: ${({ theme }) => theme.borderRadius.default};

  &:hover {
      background-color: #E9F2FF;
          color: #065485;

      > div {
        > svg {      
          stroke: #065485;
        } 
      }
    }

  ${({ $selected }) => $selected && `  
    background-color: #E9F2FF;
    color: #065485;
    > div {
      > svg {      
        stroke: #065485;
      } 
    }
    &:hover {
      background-color: #E9F2FF;
      
      > div {
        > svg {      
          stroke: #065485;
        } 
      }
    }
  `}
`
// &:hover {
//   background-color: #E9F2FF;
//   color: #065485;

//   > div {
//     > svg {      
//       stroke: #065485;
//     } 
//   }

// }

const StyledChevronIcon = styled.div<{
  $open: boolean
  $show: boolean
}>`
  height: 18px;
  width: 18px;
  transform: ${({ $open }) => ($open ? 'rotate(270deg)' : 'rotate(360deg)')};
  opacity: ${({ $show }) => ($show ? 1 : 0)};
  pointer-events: ${({ $show }) => ($show ? 'auto' : 'none')};
  transition: transform 0.2s ease;

  > svg {
    stroke: #202124;
  }

`

const SelectedTag = styled.div`
   color: #065485;
   font-weight: 700;
   position: absolute;
   right: 8px;
   top: 8px;
`