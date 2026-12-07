import styled from "styled-components";

export const StyledModalOverlay = styled.div`
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  justify-content: center;
  align-items: center;
  z-index: 1000;
`;

export const StyledModalContent = styled.div`
  background: white;
  border-radius: 8px;
  width: 90%;
  max-width: 800px;
  max-height: 800px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  box-shadow: 0 4px 8px rgba(0, 0, 0, 0.2);
`;

export const StyledModalHeader = styled.div`
  flex-shrink: 0;
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px;
  border-bottom: 1px solid #e6e6e6;
  h2 {
    margin: 0;
    font: var(--MH-Type-Title-Large);
    letter-spacing: 0;
    color: #333;
  }
`;

export const StyledModalBody = styled.div`
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 16px;
`;

export const StyledModalFooter = styled.div`
  flex-shrink: 0;
  display: flex;
  justify-content: flex-end;
  padding: 16px;
  border-top: 1px solid #e6e6e6;
`;

export const StyledModalClose = styled.button`
  background: none;
  border: none;
  font-size: 1.5rem;
  cursor: pointer;
  color: #666;
  &:hover {
    color: #333;
  }
`;

export const StyledModalButton = styled.button`
  padding: 8px 16px;
  margin-left: 8px;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  font: var(--MH-Type-Label-Base);
  letter-spacing: 0;
  &.cancel {
    background: #f0f0f0;
    color: #333;
    &:hover {
      background: #e0e0e0;
    }
  }
  &.save {
    background: #336f8a;
    color: white;
    &:hover:not(:disabled) {
      background: #2a5a6f;
    }
    &:disabled {
      background: #ccc;
      cursor: not-allowed;
    }
  }
`;

export const StyledDataSourceList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
`;

export const StyledDataSourceOption = styled.div`
  display: flex;
  align-items: center;
  gap: 24px;
  padding: 12px 14px;
  border: 1px solid #e6e6e6;
  border-radius: 8px;
  background: white;
  cursor: pointer;
  transition: all 0.2s ease-in-out;
  &:hover {
    background: #f8f9f8;
  }
  &.selected {
    border-color: #336f8a;
    // background: #f0f8f7;
  }
  input[type="checkbox"] {
    width: 16px;
    height: 16px;
    margin-top: 3px;
    flex-shrink: 0;
    cursor: pointer;
    pointer-events: auto; /* Ensure checkbox is clickable */
  }
  .datasource-details {
    flex: 1;
    min-width: 0;
  }
  .datasource-title {
    font: var(--MH-Type-Title-Base);
    letter-spacing: 0;
    color: #333;
    overflow-wrap: break-word;
  }
  .datasource-meta {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    column-gap: 8px;
    row-gap: 4px;
    font: var(--MH-Type-Body-Base);
    letter-spacing: 0;
    color: #666;
    margin-top: 6px;
  }
  .origin-badge {
    background: #f0f8f7;
    color: #336f8a;
    padding: 4px 8px;
    border-radius: 6px;
    border: 1px solid #E6E6E6;
    font: var(--MH-Type-Label-Small);
    letter-spacing: 0;
  }
  .author {
    font-weight: 500;
  }
  .updated {
    color: #999;
  }
`;

// One group of datasets in the journal's "Select data sources" window.
export const StyledSection = styled.section`
  & + & {
    margin-top: 24px;
    padding-top: 16px;
    border-top: 1px solid #e6e6e6;
  }
  .section-title,
  .section-toggle {
    display: flex;
    align-items: center;
    gap: 8px;
    margin: 0 0 4px;
    font: var(--MH-Type-Title-Base);
    letter-spacing: 0;
    color: #333;
  }
  .section-toggle {
    width: 100%;
    padding: 0;
    border: none;
    background: none;
    cursor: pointer;
    text-align: left;
  }
  .section-count {
    padding: 0 8px;
    border-radius: 10px;
    background: #f0f0f0;
    font: var(--MH-Type-Label-Base);
    color: #666;
  }
  .section-hint,
  .section-empty {
    margin: 0 0 12px;
    font: var(--MH-Type-Body-Small);
    color: #666;
  }
  .section-more {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 16px;
    margin-top: 16px;
  }
`;
