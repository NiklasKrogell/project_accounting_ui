// jest-dom adds custom jest matchers for asserting on DOM nodes.
// allows you to do things like:
// expect(element).toHaveTextContent(/react/i)
// learn more: https://github.com/testing-library/jest-dom
import '@testing-library/jest-dom';

// Every browser the app supports has structuredClone, but the jsdom of CRA's
// Jest doesn't; the charts' gesture handling (@mui/x-charts) calls it. Node's
// own structured serializer gives the same copy.
if (typeof globalThis.structuredClone === 'undefined') {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const v8 = require('v8') as typeof import('v8');
  globalThis.structuredClone = <T>(value: T): T => v8.deserialize(v8.serialize(value));
}
