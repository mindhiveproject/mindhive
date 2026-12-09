import React from 'react';
import { CanvasWidget } from '@projectstorm/react-canvas-core';
import { DiagramModel } from '@projectstorm/react-diagrams';
import uniqid from 'uniqid';
import useTranslation from 'next-translate/useTranslation';

import { DiagramCanvas } from '../DiagramCanvas';
import { TaskModel } from '../models/TaskModel';
import { DesignModel } from '../models/DesignModel';
import { StyledCreatorWidget } from './my-creator-widget';
import { removeDanglingLinks } from '../../../../shared/strictDiagramLinks';
import { hasRuleBlocks } from '../../../../../../lib/studyGraph';

export const CreatorWidget = props => {
  const { t } = useTranslation('builder');
  // force update canvas
  const forceUpdate = React.useReducer(bool => !bool)[1];

  const diagramEngine = props.engine;
  diagramEngine.openComponentModal = props.openComponentModal;
  diagramEngine.openDesignSettings = props.openDesignSettings;
  diagramEngine.openStudyPreview = props.openStudyPreview;
  diagramEngine.studyId = props.studyId;
  diagramEngine.duplicateNode = props.onDuplicateNode;

  // disable touchpad zooming
  const scrollRef = React.useRef();
  const stopScroll = e => e.preventDefault();
  React.useEffect(() => {
    const scrollEl = scrollRef.current;
    scrollEl?.addEventListener('wheel', stopScroll);
    return () => scrollEl?.removeEventListener('wheel', stopScroll);
  }, [scrollRef]);

  const shorten = text => {
    if (text && text.split(' ').length > 12) {
      const short = text
        .split(' ')
        .slice(0, 12)
        .join(' ');
      return `${short} ...`;
    }
    return text;
  };

  const onNodeDrop = event => {
    const dataString = event.dataTransfer.getData('application/x-mindhive-study-block');
    if (!dataString) return;
    let data;
    try {
      data = JSON.parse(dataString);
    } catch (e) {
      return;
    }

    // adding new component
    if (data.type === 'component') {
      props.onBeforeCanvasMutation?.();
      const node = new TaskModel({
        color: 'white',
        name: data?.name,
        details: shorten(data?.details),
        componentID: data?.componentID,
        testId: uniqid.time(),
        taskType: data?.taskType,
        subtitle: shorten(data?.subtitle),
      });

      const point = diagramEngine.getRelativeMousePoint(event);
      node.setPosition(point);

      diagramEngine.getModel().addNode(node);
      props.onAfterCanvasMutation?.();
      forceUpdate();
      props.onTaskNodeAdded?.(node);
    }

    // using a template
    if (data.type === 'study') {
      const { diagram } = data;
      // this canvas has no conditional branching block
      if (hasRuleBlocks(diagram)) {
        alert(
          t('engine.ruleBlocksNeedFlow', {}, {
            default:
              'This uses conditional branching, which this canvas cannot show. Open the study on the default canvas (without ?canvas=storm) to load it.',
          })
        );
        return;
      }
      props.onBeforeCanvasMutation?.();
      const model = new DiagramModel();
      model.deserializeModel(JSON.parse(diagram), diagramEngine);
      removeDanglingLinks(model);
      if (props.onModelReplaced) {
        props.onModelReplaced(model);
      } else {
        diagramEngine.setModel(model);
        props.onAfterCanvasMutation?.();
      }
      forceUpdate();
    }

    if (data.type === 'design') {
      props.onBeforeCanvasMutation?.();
      const node = new DesignModel({
        name: data?.name,
        details: data?.details,
        conditions: data?.conditions,
      });
      const point = diagramEngine.getRelativeMousePoint(event);
      node.setPosition(point);
      diagramEngine.getModel().addNode(node);
      props.onAfterCanvasMutation?.();
      forceUpdate();
      props.onDesignNodeAdded?.(node);
    }
  };

  return (
    <StyledCreatorWidget>
      <div className="creator-body" id="canvas">
        <div className="creator-content">
          <div
            className="creator-layer"
            onDrop={event => onNodeDrop(event)}
            onDragOver={event => {
              event.preventDefault();
            }}
            ref={scrollRef}
          >
            <DiagramCanvas>
              <CanvasWidget {...props} />
            </DiagramCanvas>
          </div>
        </div>
      </div>
    </StyledCreatorWidget>
  );
};
