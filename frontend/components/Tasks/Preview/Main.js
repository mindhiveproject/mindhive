import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { StyledPreview } from "../../styles/StyledPreview";

import TaskRun from "../Run/Main";
import useTranslation from "next-translate/useTranslation";

export default function TaskPreview({ user, study, id, close }) {
  const { t } = useTranslation('common');
  // Opened as an overlay (it has a close), the preview goes to document.body:
  // rendered in place, an ancestor's stacking context (the builder's side
  // panel sits at z-index 2) would cap its z-index and leave the page chrome
  // on top of it. The /preview page renders it as the page itself, in place.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const preview = (
    <StyledPreview>
      <div className="frame"></div>
      <div className="message">
        {close
          ? t('preview.taskPreviewMessage')
          : t('preview.closeTabToStopPreview')}
      </div>
      {close && (
        <div className="closeBtn" onClick={() => close()}>
          <span>&times;</span>
        </div>
      )}
      <div className="preview">
        <TaskRun user={user} study={study} id={id} onFinish={close} />
      </div>
    </StyledPreview>
  );

  if (!close) return preview;
  if (!mounted) return null;
  return createPortal(preview, document.body);
}
