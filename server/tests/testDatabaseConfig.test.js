const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { validateTestDatabaseConfig } = require('../src/config/db');

describe('Test Database Configuration Guardrails', () => {
  const validTestUri =
    'mongodb+srv://testuser:testpass@test-cluster.example.net/assetdesk_test?retryWrites=true&w=majority';
  const devUri =
    'mongodb+srv://devuser:devpass@dev-cluster.example.net/assetdesk?retryWrites=true&w=majority';

  it('rejects missing or non-true ASSETDESK_TEST_ENV even when MONGODB_TEST_URI is valid', () => {
    assert.throws(
      () =>
        validateTestDatabaseConfig({
          testEnv: undefined,
          testUri: validTestUri,
          devUri,
        }),
      /ASSETDESK_TEST_ENV=true/
    );

    assert.throws(
      () =>
        validateTestDatabaseConfig({
          testEnv: 'false',
          testUri: validTestUri,
          devUri,
        }),
      /ASSETDESK_TEST_ENV=true/
    );
  });

  it('rejects missing MONGODB_TEST_URI even when MONGODB_URI is populated', () => {
    assert.throws(
      () =>
        validateTestDatabaseConfig({
          testEnv: 'true',
          testUri: '',
          devUri,
        }),
      /MONGODB_TEST_URI/
    );

    assert.throws(
      () =>
        validateTestDatabaseConfig({
          testEnv: 'true',
          testUri: undefined,
          devUri,
        }),
      /MONGODB_TEST_URI/
    );
  });

  it('rejects test URIs that do not target assetdesk_test', () => {
    assert.throws(
      () =>
        validateTestDatabaseConfig({
          testEnv: 'true',
          testUri: 'mongodb://127.0.0.1:27017/assetdesk?replicaSet=rs0',
          devUri,
        }),
      /assetdesk_test/
    );

    assert.throws(
      () =>
        validateTestDatabaseConfig({
          testEnv: 'true',
          testUri: 'mongodb://127.0.0.1:27017/?replicaSet=rs0',
          devUri,
        }),
      /assetdesk_test/
    );
  });

  it('rejects a test URI identical to the configured development URI', () => {
    const sharedUri = 'mongodb://127.0.0.1:27017/assetdesk_test?replicaSet=rs0';
    assert.throws(
      () =>
        validateTestDatabaseConfig({
          testEnv: 'true',
          testUri: sharedUri,
          devUri: sharedUri,
        }),
      /must differ from MONGODB_URI/
    );
  });

  it('accepts valid test configuration for single-host SRV and multi-host replica-set URIs', () => {
    assert.equal(
      validateTestDatabaseConfig({
        testEnv: 'true',
        testUri: validTestUri,
        devUri,
      }),
      validTestUri
    );

    const multiHostUri =
      'mongodb://user:pass@host1:27017,host2:27017/assetdesk_test?replicaSet=rs0';
    assert.equal(
      validateTestDatabaseConfig({
        testEnv: 'true',
        testUri: multiHostUri,
        devUri,
      }),
      multiHostUri
    );
  });
});
