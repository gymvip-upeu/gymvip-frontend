import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createContext, SourceTextModule } from 'node:vm';
import * as environment from '../src/data/config/environment.js';

const loopbackHttp = ['http://localhost:8081', 'http://127.0.0.1:8081', 'http://127.42.0.1:8081', 'http://[::1]:8081'];
const remoteHttp = ['http://api.example.test', 'http://localhost.example.test', 'http://192.168.1.5:8081', 'http://0.0.0.0:8081', 'http://[::]:8081'];
const invalidAddresses = [
 'https://api.exa' + String.fromCharCode(10) + 'mple.test',
 'https://api.example.test/' + String.fromCharCode(0),
 'https://private:password@example.test', 'https://@example.test', 'javascript:alert(1)', 'data:text/html,private',
 '//other.example.test', 'https://api.example.test?token=private', 'https://api.example.test/#private',
 'https://api.example.test?', 'https://api.example.test#', 'https:api.example.test',
 'https://api.example.test\\@other.example.test',
];

async function configured(env = {}) {
 const module = new SourceTextModule(await readFile(new URL('../src/data/config/environment.js', import.meta.url), 'utf8'), {
  context: createContext({ URL, process: { env: { NODE_ENV: 'development' } } }),
  initializeImportMeta(meta) { meta.env = env; },
 });
 await module.link(() => { throw new Error('Configuración no debe necesitar otros módulos.'); });
 await module.evaluate();
 return module.namespace.config;
}

test('API base admite origen o prefijo v1 sin duplicar el contrato REST', () => {
 for (const value of ['https://api.example.test/', 'https://api.example.test/api/v1/', '  https://api.example.test/api/v1  ']) {
  assert.equal(environment.normalizeApiBaseUrl(value) + '/api/v1/clients', 'https://api.example.test/api/v1/clients');
 }
 for(const [input,expected] of [['',''],['/',''],[' / ',''],['/o/prefijo/','/o/prefijo'],['/gateway/api/v1/','/gateway']]) {
  assert.equal(environment.normalizeApiBaseUrl(input), expected);
 }
 assert.equal(environment.normalizeApiBaseUrl('https://api.example.test/gateway/api/v1/'),'https://api.example.test/gateway');
});

test('API base rechaza direcciones inseguras y no repite el valor recibido', () => {
 for(const value of invalidAddresses) {
  assert.throws(() => environment.normalizeApiBaseUrl(value), error => !error.message.includes('private') && /configuraci/i.test(error.message));
 }
});

test('HTTP de API se permite únicamente para loopback con DEV booleano explícito', () => {
 for(const isDev of [false, undefined, 'true', 'development', 1]) {
  for(const value of [...loopbackHttp,...remoteHttp]) assert.throws(() => environment.normalizeApiBaseUrl(value,{isDev}));
 }
 for(const value of loopbackHttp) assert.equal(environment.normalizeApiBaseUrl(value,{isDev:true}),value);
 for(const value of remoteHttp) assert.throws(() => environment.normalizeApiBaseUrl(value,{isDev:true}));
});

test('validador común del portal acepta HTTPS y restringe HTTP de desarrollo como la API', () => {
 assert.equal(typeof environment.normalizeDeploymentUrl,'function');
 for(const isDev of [false,true]) {
  assert.equal(environment.normalizeDeploymentUrl('https://portal.example.test/base/',{isDev}),'https://portal.example.test/base');
  for(const value of [...invalidAddresses,...remoteHttp,'','/','/portal']) assert.throws(() => environment.normalizeDeploymentUrl(value,{isDev}));
 }
 for(const value of loopbackHttp) {
  assert.throws(() => environment.normalizeDeploymentUrl(value,{isDev:false}));
  assert.equal(environment.normalizeDeploymentUrl(value,{isDev:true}),value);
 }
});

test('configuración aplica HTTPS a API y portal sin inferir DEV de strings o NODE_ENV', async () => {
 for(const DEV of [false,undefined,'true']) {
  for(const property of ['VITE_API_BASE_URL','VITE_PUBLIC_SITE_URL']) {
   for(const value of [...loopbackHttp,...remoteHttp,'javascript:alert(1)','https://private:password@example.test']) {
    await assert.rejects(() => configured({DEV, MODE:'development', [property]:value}), /configuraci/i);
   }
  }
 }
 for(const property of ['VITE_API_BASE_URL','VITE_PUBLIC_SITE_URL']) {
  await assert.rejects(() => configured({DEV:true,[property]:'http://remote.example.test'}),/configuraci/i);
 }
});

test('configuración conserva proxy relativo, prefijo y directorio público HTTPS en producción', async () => {
 for(const [input,expected] of [['',''],['/',''],['/gateway/api/v1/','/gateway']]) {
  const actual=await configured({DEV:false,VITE_API_BASE_URL:input,VITE_PUBLIC_SITE_URL:'https://portal.example.test/base/'});
  assert.equal(actual.apiBaseUrl,expected);
  assert.equal(actual.publicDirectoryUrl,'https://portal.example.test/base/gimnasios/');
 }
 const development=await configured({DEV:true,VITE_API_BASE_URL:'http://localhost:8081/gateway/api/v1/',VITE_PUBLIC_SITE_URL:'http://127.0.0.1:5173/portal/'});
 assert.equal(development.apiBaseUrl,'http://localhost:8081/gateway');
 assert.equal(development.publicDirectoryUrl,'http://127.0.0.1:5173/portal/gimnasios/');
});
