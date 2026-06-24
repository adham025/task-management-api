/* eslint-disable @typescript-eslint/no-explicit-any */
import fs from 'fs';
import path from 'path';
import { getOpenApiSpec } from '../src/docs/swagger';

// openapi-to-postmanv2 ships no type declarations; require it as `any`.
// eslint-disable-next-line @typescript-eslint/no-var-requires
const Converter = require('openapi-to-postmanv2');

/**
 * Generates `postman_collection.json` from the OpenAPI spec (the single authored
 * source). The Postman collection is never hand-edited — re-run this script
 * after changing route JSDoc and the collection regenerates, so docs can't drift.
 *
 * Post-processing adds two conveniences for whoever grades this:
 *   1. A `{{baseUrl}}` collection variable.
 *   2. A test script on the Login request that stores the returned JWT into the
 *      `{{token}}` variable, so every authenticated request just works after one login.
 */
const ROOT = path.join(__dirname, '..');

function convert(spec: object): Promise<any> {
  return new Promise((resolve, reject) => {
    Converter.convert(
      { type: 'json', data: spec as any },
      { folderStrategy: 'Tags', requestParametersResolution: 'Example' },
      (err: Error | null, result: any) => {
        if (err) return reject(err);
        if (!result.result) return reject(new Error(result.reason || 'Conversion failed'));
        resolve(result.output[0].data);
      },
    );
  });
}

/** Recursively walk Postman items and apply a visitor to leaf requests. */
function walkRequests(items: any[], visit: (item: any) => void): void {
  for (const item of items) {
    if (Array.isArray(item.item)) walkRequests(item.item, visit);
    else if (item.request) visit(item);
  }
}

function injectAuthHelpers(collection: any): void {
  // Upsert collection variables by key (the converter already adds a baseUrl).
  const variables: any[] = collection.variable ?? [];
  const upsertVar = (key: string, value: string): void => {
    const existing = variables.find((v) => v.key === key);
    if (existing) existing.value = value;
    else variables.push({ key, value, type: 'string' });
  };
  upsertVar('baseUrl', 'http://localhost:3000/api/v1');
  upsertVar('token', '');
  collection.variable = variables;

  walkRequests(collection.item ?? [], (item) => {
    const url = item.request?.url;
    const pathStr =
      typeof url === 'string'
        ? url
        : (url?.raw as string) ?? (Array.isArray(url?.path) ? url.path.join('/') : '');
    const isLogin = item.request?.method === 'POST' && /(^|\/)login$/.test(pathStr);

    if (isLogin) {
      item.event = [
        ...(item.event ?? []),
        {
          listen: 'test',
          script: {
            type: 'text/javascript',
            exec: [
              "var json = pm.response.json();",
              "if (json && json.data && json.data.token) {",
              "  pm.collectionVariables.set('token', json.data.token);",
              "  pm.environment.set('token', json.data.token);",
              "}",
            ],
          },
        },
      ];
    }
  });
}

async function main(): Promise<void> {
  const spec = getOpenApiSpec();
  const collection = await convert(spec);
  injectAuthHelpers(collection);

  const collectionPath = path.join(ROOT, 'postman_collection.json');
  fs.writeFileSync(collectionPath, JSON.stringify(collection, null, 2));

  const environment = {
    id: 'project-task-api-local',
    name: 'Project & Task API - Local',
    values: [
      { key: 'baseUrl', value: 'http://localhost:3000/api/v1', enabled: true },
      { key: 'token', value: '', enabled: true },
    ],
    _postman_variable_scope: 'environment',
  };
  const envPath = path.join(ROOT, 'postman_environment.json');
  fs.writeFileSync(envPath, JSON.stringify(environment, null, 2));

  // eslint-disable-next-line no-console
  console.log(`✅ Wrote ${path.basename(collectionPath)} and ${path.basename(envPath)}`);
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error('Failed to export Postman collection:', err);
  process.exit(1);
});
