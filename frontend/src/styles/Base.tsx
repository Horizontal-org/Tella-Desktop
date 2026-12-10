import styled from "styled-components";

export const Input = styled.input`
  width: 100%;
  padding: 0.75rem;
  border-radius: ${({ theme }) => theme.borderRadius.default};
  border: 1px solid ${({ theme }) => theme.colors.lightGray};
  color: ${({ theme }) => theme.colors.lightGray};
  outline: none;
  font-size: ${({ theme }) => theme.fontSizes.medium};
  
  &:focus {
    border-color: ${({ theme }) => theme.colors.primary};
    box-shadow: 0 0 0 2px rgba(59, 130, 246, 0.3);
  }
`;


export const DialogError = styled.p`
  color: ${({ theme }) => theme.colors.error};
`

export const DialogSuccess = styled.p`
  color: ${({ theme }) => theme.colors.success};
`
