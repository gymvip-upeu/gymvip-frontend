import { assertRepository } from '../repository/contract.js';
import { FAQ_OPERATIONS } from '../repository/faqRepository.js';
import { validRecord, validContent, normalizeFaqText } from '../model/faq.js';

/** Application actions depend only on the faq port, never on HTTP or React. */
export function createFaqUseCases(repository) {
  assertRepository(repository, FAQ_OPERATIONS, 'faq');
  const { getFaqCatalogApi, createFaqApi, editFaqApi, transitionFaqApi } = repository;
async function readFaqCatalog(token, signal) {
  const records = await getFaqCatalogApi(token, signal);
  if (!Array.isArray(records) || !records.every(validRecord)) {
    throw new Error('El catálogo recibido tiene un formato inválido.');
  }
  return records;
}

async function saveFaq({ action, record, values, records = [] }, token) {
  if (action === 'create' || action === 'edit') {
    const content = { category: values.category, question: values.question.trim(), answer: values.answer.trim() };
    if (!validContent(content)) throw new Error('Completa la categoría, la pregunta y la respuesta.');
    const duplicate = records.find(item => item.id !== record?.id && [item.content, item.proposal]
      .some(version => version && normalizeFaqText(version.question) === normalizeFaqText(content.question)));
    if (duplicate) {
      const error = new Error('Ya existe una pregunta equivalente.');
      error.duplicate = duplicate;
      throw error;
    }
    return action === 'create' ? createFaqApi(content, token) : editFaqApi(record.id, record.revision, content, token);
  }
  if (!['publish', 'activate', 'deactivate'].includes(action)) throw new Error('Acción inválida.');
  return transitionFaqApi(record.id, record.revision, action, token);
}
  return Object.freeze({
    getFaqCatalogApi: (...args) => repository.getFaqCatalogApi(...args),
    createFaqApi: (...args) => repository.createFaqApi(...args),
    editFaqApi: (...args) => repository.editFaqApi(...args),
    transitionFaqApi: (...args) => repository.transitionFaqApi(...args),
    readFaqCatalog,
    saveFaq,
  });
}
