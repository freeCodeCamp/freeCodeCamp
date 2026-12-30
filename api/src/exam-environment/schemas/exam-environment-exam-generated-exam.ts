import { Type } from '@fastify/type-provider-typebox';
import { STANDARD_ERROR } from '../utils/errors.js';

export const examEnvironmentPostExamGeneratedExam = {
  body: Type.Object({
    examId: Type.String({ format: 'objectid' })
  }),
  headers: Type.Object({
    'exam-environment-authorization-token': Type.String()
  }),
  response: {
    200: Type.Object({
      exam: Type.Record(Type.String(), Type.Unknown()),
      examAttempt: Type.Record(Type.String(), Type.Unknown())
    }),
    400: STANDARD_ERROR,
    403: STANDARD_ERROR,
    404: STANDARD_ERROR,
    429: STANDARD_ERROR,
    500: STANDARD_ERROR
  }
};
