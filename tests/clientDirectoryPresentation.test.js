import test from 'node:test';
import assert from 'node:assert/strict';
import { clientDirectoryPresentation } from '../src/presentation/model/clientDirectoryPresentation.js';
test('responsable sin miembros recibe una explicación de sede y solo acciones disponibles',()=>{
 const result=clientDirectoryPresentation({user:{roles:['GERENTE_SEDE']},query:'',canImport:false});
 assert.match(result.title,/sede/i);assert.match(result.subtitle,/Nuevo Miembro/);assert.doesNotMatch(result.subtitle,/Importar/);
 assert.equal(result.canCreate,true);assert.equal(result.canEdit,true);
});
test('cuenta de consulta no recibe sugerencia de crear o cobrar miembros',()=>{
 const result=clientDirectoryPresentation({user:{roles:['AUDITOR_EMPRESA']},query:'',canImport:false});
 assert.equal(result.canCreate,false);assert.equal(result.canEdit,false);assert.equal(result.canSell,false);
 assert.doesNotMatch(result.subtitle,/Nuevo Miembro|Importar/);
});
test('búsqueda sin coincidencias no afirma que no existen miembros ni recomienda otra sede',()=>{
 const result=clientDirectoryPresentation({user:{roles:['GERENTE_SEDE']},query:'  MAR-1001 ',canImport:false});
 assert.match(result.title,/coincidencias/i);assert.match(result.subtitle,/búsqueda/i);assert.doesNotMatch(result.title,/aún no tiene/);
});
test('administrador muestra importación únicamente cuando está disponible en esa vista',()=>{
 const result=clientDirectoryPresentation({user:{roles:['ADMIN_EMPRESA']},query:'',canImport:true});
 assert.match(result.subtitle,/Nuevo Miembro/);assert.match(result.subtitle,/Importar Miembros/);assert.doesNotMatch(result.context,/otras empresas/);
});
