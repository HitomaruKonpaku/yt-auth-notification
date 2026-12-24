module.exports = {
  moduleFileExtensions: ['js', 'json', 'ts'],
  rootDir: 'src',
  roots: [
    '<rootDir>',
    '<rootDir>/../client/src',
  ],
  testRegex: '.*\.spec\.ts$',
  transform: { '^.+\.(t|j)s$': 'ts-jest' },
  collectCoverageFrom: ['**/*.(t|j)s'],
  coverageDirectory: '../coverage',
  testEnvironment: 'node',
  moduleNameMapper: {
    '^youtubei\\.js$': '<rootDir>/test-mocks/youtubei.js.mock.ts',
    '^nanoid$': '<rootDir>/test-mocks/nanoid.mock.ts',
  },
};
