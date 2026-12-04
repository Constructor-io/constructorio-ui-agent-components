import ConstructorIOClient from '@constructor-io/constructorio-client-javascript';

import { type AgentComponent, componentTag } from '@src/utils/libraryTag';

/**
 * A Constructor client for a component given only `apiKey`, tagged as the component's. It reads the
 * shopper's ids from the browser, as the site's own Constructor client does, so it needs a browser.
 */
export function createCioClient(args: {
  apiKey: string;
  testCells?: Record<string, string>;
  component: AgentComponent;
}): ConstructorIOClient {
  const { apiKey, testCells, component } = args;
  return new ConstructorIOClient({
    apiKey,
    sendTrackingEvents: true,
    version: componentTag(component),
    ...(testCells && { testCells }),
  });
}
