import test from 'node:test';
import assert from 'node:assert/strict';
import {extractCpfCandidates} from '../src/services/cnhCpf.js';
import {readFileSync} from 'node:fs';
// Teste com a mesma validação usada na aplicação, sem importar a UI React.
const source = readFileSync(new URL('../src/App.jsx',import.meta.url),'utf8');
const digits = source.match(/function onlyDigits\(value\) \{[\s\S]*?\n\}/)[0];
const validation = source.match(/function isValidCpf\(value\) \{[\s\S]*?\n\}/)[0];
const valid = new Function(digits+'\n'+validation+'\nreturn isValidCpf;')();
// Números sintéticos de teste, sem associação a qualquer pessoa.
const cpf = '12345678909', other = '98765432100';
test('CPF formatado',()=>assert.deepEqual(extractCpfCandidates('CPF\n123.456.789-09',valid),[cpf]));
test('CPF contínuo com rótulo',()=>assert.deepEqual(extractCpfCandidates('CPF: 12345678909',valid),[cpf]));
test('não interpreta registro CNH sem rótulo',()=>assert.deepEqual(extractCpfCandidates('REGISTRO 12345678909',valid),[]));
test('inválido ou sequência repetida',()=>assert.deepEqual(extractCpfCandidates('123.456.789-00 CPF 11111111111',valid),[]));
test('não substitui letras por dígitos',()=>assert.deepEqual(extractCpfCandidates('CPF 123.456.789-O9',valid),[]));
test('deduplica e preserva ambiguidade',()=>assert.deepEqual(extractCpfCandidates('123.456.789-09 CPF 12345678909 987.654.321-00',valid),[cpf,other]));
test('não captura CPF dentro de número maior',()=>assert.deepEqual(extractCpfCandidates('CPF 123456789099 9123.456.789-09',valid),[]));
test('CIN rótulo bilíngue',()=>assert.deepEqual(extractCpfCandidates('REGISTRO GERAL - CPF / PERSONAL NUMBER\n12345678909',valid),[cpf]));
test('RG sem CPF não inventa CPF',()=>assert.deepEqual(extractCpfCandidates('REGISTRO GERAL 12345678909\nNOME PESSOA DEMONSTRATIVA',valid),[]));
