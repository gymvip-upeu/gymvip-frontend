import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ThemeProvider, CssBaseline, Container } from '@mui/material';
import theme from '../../src/presentation/theme/gymVipMuiTheme.js';
import { ApplicationProvider } from '../../src/presentation/contexts/ApplicationContext.jsx';
import CorporateMembershipPanel from '../../src/presentation/pages/members/CorporateMembershipPanel.jsx';
import { createCorporateMembershipUseCases } from '../../src/domain/usecase/corporateMembershipUseCases.js';
import { createCorporateMembershipRepository } from '../../src/data/repository/corporateMembershipRepository.js';

const client='11111111-1111-4111-8111-111111111111',period='22222222-2222-4222-8222-222222222222';
const organizationId='33333333-3333-4333-8333-333333333333',branchId='44444444-4444-4444-8444-444444444444';
const employee='66666666-6666-4666-8666-666666666666';
const mode=new URLSearchParams(location.search).get('case');
const qa=window.corporateQA={writes:[],failRead:false,readOnly:false,pending:null,release:null};
const states=new Map();
function state(owner,part,scope){
  if(!states.has(owner))states.set(owner,{clientId:owner,periodId:part,asOfDate:'2026-12-09',maxMembers:2,paid:true,cancelled:false,
    canConfigure:true,canManage:false,contract:null,nominees:[]});
  const result=states.get(owner);
  if((mode==='readonly'||mode==='context')&&!result.contract){
    result.contract={membershipId:owner,requestId:'55555555-5555-4555-8555-555555555555',code:'COR-123456789A',organizationId:scope.organizationId,branchId:scope.branchId,sponsorRuc:'20138122256',sponsorName:owner===client?'Patrocinador QA':'Patrocinador B',revision:1};
    result.canConfigure=false;result.canManage=mode!=='readonly';
  }
  return result;
}
const response=value=>structuredClone(value);
const remote={
  async read(owner,part,scope){
    if(qa.failRead)throw new Error('Consulta QA fallida. Actualiza el contrato.');
    const value=state(owner,part,scope);
    return response({...value,...(qa.readOnly?{canConfigure:false,canManage:false}:{})});
  },
  async create(owner,part,scope,payload){
    qa.writes.push({kind:'CREATE',owner,payload:response(payload)});
    const value=state(owner,part,scope);
    if(mode==='pending'&&qa.writes.length===1)throw Object.assign(new Error('Resultado pendiente de confirmar.'),{uncertain:true});
    value.contract={membershipId:owner,requestId:payload.requestId,code:'COR-123456789A',...scope,sponsorRuc:payload.sponsorRuc,sponsorName:payload.sponsorName,revision:1};
    value.canConfigure=false;value.canManage=true;
    if(mode==='unknown'&&qa.writes.length===1)throw Object.assign(new Error('Se perdió la respuesta.'),{uncertain:true});
    return response(value);
  },
  async nominate(owner,part,scope,payload){
    qa.writes.push({kind:'NOMINATE',owner,payload:response(payload)});
    const value=state(owner,part,scope);
    if(mode==='context')await new Promise(resolve=>{qa.release=resolve;});
    value.nominees=[{clientId:payload.beneficiaryClientId,name:payload.beneficiaryClientId===owner?'Pagador QA':'Socio QA',code:'SOC-QA',active:true}];
    value.contract.revision++;return response(value);
  },
  async revoke(owner,part,scope,person,payload){
    qa.writes.push({kind:'REVOKE',owner,payload:response(payload)});
    const value=state(owner,part,scope);value.nominees=value.nominees.map(row=>row.clientId===person?{...row,active:false}:row);value.contract.revision++;return response(value);
  },
};
const services={corporateMembership:createCorporateMembershipUseCases(createCorporateMembershipRepository(remote)),membershipAccess:{async candidates(){return[{id:employee,name:'Socio QA',code:'SOC-QA'}];}}};
function Harness(){
  const [owner,setOwner]=useState(client);
  window.switchCorporateCompany=()=>setOwner('77777777-7777-4777-8777-777777777777');
  const foreign=owner!==client;
  return <ThemeProvider theme={theme}><CssBaseline/><ApplicationProvider services={services}><Container maxWidth="md" sx={{py:3}}>
    <CorporateMembershipPanel client={{id:owner}} periods={[{id:period,planName:'Convenio de prueba',startDate:'2026-12-01'}]}
      organizationId={foreign?'88888888-8888-4888-8888-888888888888':organizationId} branchId={foreign?'99999999-9999-4999-8999-999999999999':branchId} token="synthetic-qa"/>
  </Container></ApplicationProvider></ThemeProvider>;
}
createRoot(document.getElementById('root')).render(<Harness/>);
