/*
 * Script that will add `id` fields to the `questions`, `wrong_answers`, and
 * `correct_answers` of an exam file where the `id` doesn't exist.
 */
import { readFileSync, writeFileSync } from 'fs';
import { customAlphabet } from 'nanoid';
import yaml from 'js-yaml';

const newId = customAlphabet('1234567890abcdefghijklmnopqrstuvwxyz', 10);

// Change this to the path of the file you want to add id's to
const examPath = './exams/example-certification-exam.yml';
const examFile = readFileSync(examPath, { encoding: 'utf-8' });
const examJson = yaml.load(examFile);

// The strangeness of how the id's are added below is to keep the id at the top
// of each object when rewriting the YAML at the end
function ensureId({ id, ...fields }) {
  return { id: id || newId(), ...fields };
}

examJson.questions = (examJson.questions ?? []).map(question => ({
  ...ensureId(question),
  wrongAnswers: (question.wrongAnswers ?? []).map(ensureId),
  correctAnswers: (question.correctAnswers ?? []).map(ensureId)
}));

const yamlStr = yaml.dump(examJson);
writeFileSync(examPath, yamlStr, 'utf8');
