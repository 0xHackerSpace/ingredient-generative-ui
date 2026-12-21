import { Renderer, type ActionEvent, type OpenUIError } from '@openuidev/react-lang';

import { library } from './library';

type OutputViewProps = {
  response: string;
  isStreaming: boolean;
  onAction: (event: ActionEvent) => void;
  onError?: (errors: OpenUIError[]) => void;
};

// Its own module so the renderer, the library and zod load only when something is generated.
function OutputView({ response, isStreaming, onAction, onError }: OutputViewProps) {
  return (
    <Renderer
      library={library}
      response={response}
      isStreaming={isStreaming}
      onAction={onAction}
      onError={onError}
    />
  );
}

export default OutputView;
