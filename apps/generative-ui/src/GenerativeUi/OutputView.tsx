import {
  Renderer,
  type ActionEvent,
  type OpenUIError,
  type ParseResult,
} from '@openuidev/react-lang';

import { library } from './library';

type OutputViewProps = {
  response: string;
  isStreaming: boolean;
  onAction: (event: ActionEvent) => void;
  onError?: (errors: OpenUIError[]) => void;
  onParseResult?: (result: ParseResult | null) => void;
};

// Its own module so the renderer, the library and zod load only when something is generated.
function OutputView({ response, isStreaming, onAction, onError, onParseResult }: OutputViewProps) {
  return (
    <Renderer
      library={library}
      response={response}
      isStreaming={isStreaming}
      onAction={onAction}
      onError={onError}
      onParseResult={onParseResult}
    />
  );
}

export default OutputView;
