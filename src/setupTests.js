import '@testing-library/jest-dom';
import { TextEncoder, TextDecoder } from 'util';

global.TextEncoder = TextEncoder;
global.TextDecoder = TextDecoder;

if (typeof Blob !== 'undefined' && !Blob.prototype.arrayBuffer) {
  Blob.prototype.arrayBuffer = function arrayBuffer() {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error || new Error('Blob read error'));
      reader.readAsArrayBuffer(this);
    });
  };
}

let mockInMemoryToken = null;

// Global mock for apiClient during Jest test runs
jest.mock('./services/api', () => ({
  __esModule: true,
  setInMemoryToken: jest.fn((t) => {
    mockInMemoryToken = t || null;
  }),
  getInMemoryToken: jest.fn(() => mockInMemoryToken),
  clearInMemoryToken: jest.fn(() => {
    mockInMemoryToken = null;
  }),
  default: {
    get: jest.fn().mockResolvedValue([]),
    post: jest.fn().mockResolvedValue({}),
    put: jest.fn().mockResolvedValue({}),
    patch: jest.fn().mockResolvedValue({}),
    delete: jest.fn().mockResolvedValue({})
  },
  apiClient: {
    get: jest.fn().mockResolvedValue([]),
    post: jest.fn().mockResolvedValue({}),
    put: jest.fn().mockResolvedValue({}),
    patch: jest.fn().mockResolvedValue({}),
    delete: jest.fn().mockResolvedValue({})
  }
}));
