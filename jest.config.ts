import type { Config } from 'jest';

const config: Config = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/src', '<rootDir>/tests'],
  testMatch: ['**/*.test.ts'],
  setupFiles: ['<rootDir>/tests/setup.ts'],
  clearMocks: true,
  collectCoverageFrom: [
    'src/services/**/*.ts',
    'src/common/**/*.ts',
    'src/middlewares/**/*.ts',
  ],
  coverageDirectory: '<rootDir>/coverage',
  // Decorator metadata needs isolatedModules off; ts-jest handles tsconfig automatically.
};

export default config;
