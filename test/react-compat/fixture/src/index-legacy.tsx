import * as React from 'react';
import * as ReactDOM from 'react-dom';
import '@constructor-io/constructorio-ui-agent-components/styles.css';
import { App } from './App';

const root = document.getElementById('root');
if (root) {
  ReactDOM.render(<App />, root);
}
