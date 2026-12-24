import {
  describe,
  test,
  expect,
  beforeAll,
  afterEach,
  beforeEach,
  vi
} from 'vitest';

import { Certification } from '@freecodecamp/shared/config/certification-settings';
import {
  defaultUserEmail,
  defaultUserId,
  devLogin,
  resetDefaultUser,
  setupServer,
  superRequest
} from '../../../vitest.utils.js';
import { getChallenges } from '../../utils/get-challenges.js';
import { createCertLookup } from './certificate.js';

const mocks = vi.hoisted(() => ({ certClaimingUnavailable: false }));

vi.mock(
  '@freecodecamp/shared/config/certification-settings',
  async importOriginal => {
    const actual =
      await importOriginal<
        typeof import('@freecodecamp/shared/config/certification-settings')
      >();
    return {
      ...actual,
      isCertClaimable: (cert: Certification) =>
        !mocks.certClaimingUnavailable || actual.isCertClaimable(cert)
    };
  }
);

describe('certificate routes', () => {
  setupServer();
  describe('Authenticated user', () => {
    let setCookies: string[];

    // Authenticate user
    beforeAll(async () => {
      setCookies = await devLogin();
    });

    afterEach(() => {
      vi.restoreAllMocks();
    });

    describe('PUT /certificate/verify', () => {
      beforeEach(async () => {
        await resetDefaultUser();
        await fastifyTestInstance.prisma.user.updateMany({
          where: { email: defaultUserEmail },
          data: {
            name: 'fcc',
            username: 'fcc',
            completedChallenges: []
          }
        });
      });

      test('should return 400 if no certSlug', async () => {
        const response = await superRequest('/certificate/verify', {
          method: 'PUT',
          setCookies
        }).send({});

        expect(response.body).toMatchObject({
          response: {
            message: 'flash.wrong-name',
            variables: { name: '' }
          }
        });
        expect(response.status).toBe(400);
      });

      test('should return 400 if certSlug is invalid', async () => {
        const count = vi.fn();
        const originalSentry = fastifyTestInstance.Sentry;
        fastifyTestInstance.Sentry = {
          ...originalSentry,
          metrics: { ...originalSentry.metrics, count }
        };

        const response = await superRequest('/certificate/verify', {
          method: 'PUT',
          setCookies
        }).send({
          certSlug: 'non-existant'
        });

        fastifyTestInstance.Sentry = originalSentry;

        expect(response.body).toMatchObject({
          response: {
            message: 'flash.wrong-name',
            variables: { name: 'non-existant' }
          }
        });
        expect(response.status).toBe(400);
        expect(count).toHaveBeenCalledWith('certificate.claim_blocked', 1, {
          attributes: { reason: 'unknown_slug' }
        });
      });

      // TODO: Revisit this test after deciding if we need/want to fetch the
      // entire user during authorization or just the user id.
      test('should return 500 and capture an exception if user not found in db', async () => {
        const findUniqueForAuth =
          fastifyTestInstance.prisma.user.findUnique.bind(
            fastifyTestInstance.prisma.user
          );

        vi.spyOn(fastifyTestInstance.prisma.user, 'findUnique')
          .mockImplementationOnce(findUniqueForAuth)
          .mockResolvedValueOnce(null);

        const captureException = vi.fn();
        const count = vi.fn();
        const originalSentry = fastifyTestInstance.Sentry;
        fastifyTestInstance.Sentry = {
          ...originalSentry,
          captureException,
          metrics: { ...originalSentry.metrics, count }
        };

        const response = await superRequest('/certificate/verify', {
          method: 'PUT',
          setCookies
        }).send({
          certSlug: Certification.RespWebDesign
        });

        fastifyTestInstance.Sentry = originalSentry;

        expect(response.body).toStrictEqual({
          message: 'flash.went-wrong',
          type: 'danger'
        });
        expect(response.status).toBe(500);
        expect(captureException).toHaveBeenCalledOnce();
        expect(count).toHaveBeenCalledWith('certificate.claim_user_missing', 1);
      });

      test('should return 400 if user has not set a `name`', async () => {
        await fastifyTestInstance.prisma.user.update({
          where: { id: defaultUserId },
          data: {
            name: null
          }
        });

        const count = vi.fn();
        const originalSentry = fastifyTestInstance.Sentry;
        fastifyTestInstance.Sentry = {
          ...originalSentry,
          metrics: { ...originalSentry.metrics, count }
        };

        const response = await superRequest('/certificate/verify', {
          method: 'PUT',
          setCookies
        }).send({
          certSlug: Certification.RespWebDesign
        });

        fastifyTestInstance.Sentry = originalSentry;

        expect(response.body).toMatchObject({
          response: {
            type: 'info',
            message: 'flash.name-needed'
          },
          isCertMap: {
            is2018DataVisCert: false,
            isA2EnglishCert: false,
            isB1EnglishCert: false,
            isApisMicroservicesCert: false,
            isBackEndCert: false,
            isBackEndDevApisCertV9: false,
            isCollegeAlgebraPyCertV8: false,
            isDataAnalysisPyCertV7: false,
            isDataVisCert: false,
            isFoundationalCSharpCertV8: false,
            isFrontEndCert: false,
            isFrontEndLibsCert: false,
            isFrontEndLibsCertV9: false,
            isFullStackCert: false,
            isInfosecCertV7: false,
            isInfosecQaCert: false,
            isJsAlgoDataStructCert: false,
            isMachineLearningPyCertV7: false,
            isPythonCertV9: false,
            isQaCertV7: false,
            isRelationalDatabaseCertV8: false,
            isRelationalDatabaseCertV9: false,
            isRespWebDesignCert: false,
            isSciCompPyCertV7: false,
            isJavascriptCertV9: false,
            isRespWebDesignCertV9: false
          },
          completedChallenges: []
        });
        expect(response.status).toBe(400);
        expect(count).toHaveBeenCalledWith('certificate.claim_blocked', 1, {
          attributes: {
            certSlug: Certification.RespWebDesign,
            reason: 'name_missing'
          }
        });
      });

      test('should return 200 if user already claimed cert', async () => {
        await fastifyTestInstance.prisma.user.updateMany({
          where: { email: defaultUserEmail },
          data: {
            isRespWebDesignCert: true
          }
        });

        const count = vi.fn();
        const originalSentry = fastifyTestInstance.Sentry;
        fastifyTestInstance.Sentry = {
          ...originalSentry,
          metrics: { ...originalSentry.metrics, count }
        };

        const response = await superRequest('/certificate/verify', {
          method: 'PUT',
          setCookies
        }).send({
          certSlug: Certification.RespWebDesign
        });

        fastifyTestInstance.Sentry = originalSentry;

        // oxlint-disable-next-line typescript/no-unsafe-member-access
        expect(response.body.response).toStrictEqual({
          type: 'info',
          message: 'flash.already-claimed',
          variables: {
            name: 'Legacy Responsive Web Design V8'
          }
        });

        expect(response.status).toBe(200);
        expect(count).toHaveBeenCalledWith('certificate.claim_blocked', 1, {
          attributes: {
            certSlug: Certification.RespWebDesign,
            reason: 'already_claimed'
          }
        });
      });

      test('should return 400 if not all requirements have been met to claim', async () => {
        await fastifyTestInstance.prisma.user.updateMany({
          where: { email: defaultUserEmail },
          data: {
            completedChallenges: [
              { id: '587d78af367417b2b2512b03', completedDate: 123456789 },
              { id: '587d78af367417b2b2512b04', completedDate: 123456789 },
              { id: '587d78b0367417b2b2512b05', completedDate: 123456789 },
              { id: 'bd7158d8c242eddfaeb5bd13', completedDate: 123456789 }
            ],
            isRespWebDesignCert: false
          }
        });

        const count = vi.fn();
        const originalSentry = fastifyTestInstance.Sentry;
        fastifyTestInstance.Sentry = {
          ...originalSentry,
          metrics: { ...originalSentry.metrics, count }
        };

        const response = await superRequest('/certificate/verify', {
          method: 'PUT',
          setCookies
        }).send({
          certSlug: Certification.RespWebDesign
        });

        fastifyTestInstance.Sentry = originalSentry;

        // oxlint-disable-next-line typescript/no-unsafe-member-access
        expect(response.body.response).toStrictEqual({
          message: 'flash.incomplete-steps',
          type: 'info',
          variables: { name: 'Legacy Responsive Web Design V8' }
        });
        expect(response.status).toBe(400);
        expect(count).toHaveBeenCalledWith('certificate.claim_blocked', 1, {
          attributes: {
            certSlug: Certification.RespWebDesign,
            reason: 'incomplete_steps'
          }
        });
      });

      // Note: Email does not actually send (work) in development, but status should still be 200.
      test('should send the certified email when full stack developer v9 is claimed', async () => {
        await fastifyTestInstance.prisma.user.updateMany({
          where: { email: defaultUserEmail },
          data: {
            completedChallenges: [
              { id: 'bd7158d8c442eddfaeb5bd18', completedDate: 123456789 },
              { id: '587d78af367417b2b2512b03', completedDate: 123456789 },
              { id: '587d78af367417b2b2512b04', completedDate: 123456789 },
              { id: '587d78b0367417b2b2512b05', completedDate: 123456789 },
              { id: 'bd7158d8c242eddfaeb5bd13', completedDate: 123456789 }
            ],
            isFullStackDeveloperCertV9: true
          }
        });

        const spy = vi.spyOn(fastifyTestInstance, 'sendEmail');

        const response = await superRequest('/certificate/verify', {
          method: 'PUT',
          setCookies
        }).send({
          certSlug: Certification.RespWebDesign
        });

        expect(spy).toHaveBeenCalled();
        expect(response.status).toBe(200);
      });

      test('should capture an exception if the congratulations email fails to send', async () => {
        await fastifyTestInstance.prisma.user.updateMany({
          where: { email: defaultUserEmail },
          data: {
            completedChallenges: [
              { id: 'bd7158d8c442eddfaeb5bd18', completedDate: 123456789 },
              { id: '587d78af367417b2b2512b03', completedDate: 123456789 },
              { id: '587d78af367417b2b2512b04', completedDate: 123456789 },
              { id: '587d78b0367417b2b2512b05', completedDate: 123456789 },
              { id: 'bd7158d8c242eddfaeb5bd13', completedDate: 123456789 }
            ],
            isFullStackDeveloperCertV9: true
          }
        });

        vi.spyOn(fastifyTestInstance, 'sendEmail').mockRejectedValueOnce(
          new Error('send failed')
        );
        const captureException = vi.fn();
        const originalSentry = fastifyTestInstance.Sentry;
        fastifyTestInstance.Sentry = { ...originalSentry, captureException };

        const response = await superRequest('/certificate/verify', {
          method: 'PUT',
          setCookies
        }).send({
          certSlug: Certification.RespWebDesign
        });

        fastifyTestInstance.Sentry = originalSentry;

        expect(captureException).toHaveBeenCalledOnce();
        expect(response.status).toBe(200);
      });

      test('should return 200 if all went well', async () => {
        await fastifyTestInstance.prisma.user.updateMany({
          where: { email: defaultUserEmail },
          data: {
            completedChallenges: [
              { id: 'bd7158d8c442eddfaeb5bd18', completedDate: 123456789 },
              { id: '587d78af367417b2b2512b03', completedDate: 123456789 },
              { id: '587d78af367417b2b2512b04', completedDate: 123456789 },
              { id: '587d78b0367417b2b2512b05', completedDate: 123456789 },
              { id: 'bd7158d8c242eddfaeb5bd13', completedDate: 123456789 }
            ],
            isRespWebDesignCert: false
          }
        });

        const count = vi.fn();
        const originalSentry = fastifyTestInstance.Sentry;
        fastifyTestInstance.Sentry = {
          ...originalSentry,
          metrics: { ...originalSentry.metrics, count }
        };

        const response = await superRequest('/certificate/verify', {
          method: 'PUT',
          setCookies
        }).send({
          certSlug: Certification.RespWebDesign
        });

        fastifyTestInstance.Sentry = originalSentry;

        const user = await fastifyTestInstance.prisma.user.findFirst({
          where: { email: defaultUserEmail }
        });

        expect(user).toMatchObject({ isRespWebDesignCert: true });
        expect(response.body).toStrictEqual({
          response: {
            message: 'flash.cert-claim-success',
            type: 'success',
            variables: {
              name: 'Legacy Responsive Web Design V8',
              username: 'fcc'
            }
          },
          isCertMap: {
            is2018DataVisCert: false,
            isA1ChineseCert: false,
            isA2ChineseCert: false,
            isA2EnglishCert: false,
            isA2SpanishCert: false,
            isApisMicroservicesCert: false,
            isB1EnglishCert: false,
            isBackEndCert: false,
            isBackEndDevApisCertV9: false,
            isCollegeAlgebraPyCertV8: false,
            isDataAnalysisPyCertV7: false,
            isDataVisCert: false,
            isFoundationalCSharpCertV8: false,
            isFrontEndCert: false,
            isFrontEndLibsCert: false,
            isFrontEndLibsCertV9: false,
            isFullStackCert: false,
            isFullStackDeveloperCertV9: false,
            isInfosecCertV7: false,
            isInfosecQaCert: false,
            isJavascriptCertV9: false,
            isJsAlgoDataStructCert: false,
            isJsAlgoDataStructCertV8: false,
            isMachineLearningPyCertV7: false,
            isPythonCertV9: false,
            isQaCertV7: false,
            isRelationalDatabaseCertV8: false,
            isRelationalDatabaseCertV9: false,
            isRespWebDesignCert: true,
            isRespWebDesignCertV9: false,
            isSciCompPyCertV7: false
          },
          completedChallenges: [
            {
              completedDate: 123456789,
              files: [],
              id: 'bd7158d8c442eddfaeb5bd18'
            },
            {
              completedDate: 123456789,
              files: [],
              id: '587d78af367417b2b2512b03'
            },
            {
              completedDate: 123456789,
              files: [],
              id: '587d78af367417b2b2512b04'
            },
            {
              completedDate: 123456789,
              files: [],
              id: '587d78b0367417b2b2512b05'
            },
            {
              completedDate: 123456789,
              files: [],
              id: 'bd7158d8c242eddfaeb5bd13'
            },
            {
              challengeType: 7,
              // TODO: use matcher for date near now
              // oxlint-disable-next-line typescript/no-unsafe-assignment
              completedDate: expect.any(Number),
              files: [],
              id: '561add10cb82ac38a17513bc'
            }
          ]
        });
        expect(count).toHaveBeenCalledWith('certificate.claimed', 1, {
          attributes: { certSlug: Certification.RespWebDesign }
        });
        expect(response.status).toBe(200);
      });

      // Tests for all certifications as to what may currently be claimed, and what may no longer be claimed
      test('should return 400 if certSlug is not allowed', async () => {
        const claimableCerts = [
          Certification.RespWebDesign,
          // TODO: Enable, once these are no longer "upcoming".
          // Certification.RespWebDesignV9,
          // Certification.JsV9,
          Certification.JsAlgoDataStruct,
          Certification.FrontEndDevLibs,
          Certification.DataVis,
          Certification.RelationalDb,
          Certification.BackEndDevApis,
          Certification.QualityAssurance,
          Certification.SciCompPy,
          Certification.DataAnalysisPy,
          Certification.InfoSec,
          Certification.MachineLearningPy,
          Certification.CollegeAlgebraPy,
          Certification.FoundationalCSharp,
          Certification.LegacyFrontEnd,
          Certification.LegacyBackEnd,
          Certification.LegacyDataVis,
          Certification.LegacyInfoSecQa,
          Certification.LegacyFullStack
        ];
        const unclaimableCerts = ['fake-slug'];

        for (const certSlug of claimableCerts) {
          const response = await superRequest('/certificate/verify', {
            method: 'PUT',
            setCookies
          }).send({
            certSlug
          });

          // `flash.incomplete-steps` comes after the check for whether a certification may be claimed or not.
          expect(response.body).toMatchObject({
            response: { message: 'flash.incomplete-steps' }
          });
          expect(response.status).toBe(400);
        }

        for (const certSlug of unclaimableCerts) {
          const response = await superRequest('/certificate/verify', {
            method: 'PUT',
            setCookies
          }).send({
            certSlug
          });

          expect(response.body).toMatchObject({
            response: {
              variables: { name: certSlug },
              message: 'flash.wrong-name'
            }
          });
          expect(response.status).toBe(400);
        }
      });

      test('should return 400 if claiming is unavailable', async () => {
        mocks.certClaimingUnavailable = true;

        const response = await superRequest('/certificate/verify', {
          method: 'PUT',
          setCookies
        }).send({
          certSlug: Certification.RespWebDesign
        });

        mocks.certClaimingUnavailable = false;

        expect(response.body).toStrictEqual({
          response: {
            type: 'info',
            message: 'flash.cert-claiming-unavailable'
          }
        });
        expect(response.status).toBe(400);
      });

      test('should still allow claiming the C# cert while claiming is unavailable', async () => {
        mocks.certClaimingUnavailable = true;

        const response = await superRequest('/certificate/verify', {
          method: 'PUT',
          setCookies
        }).send({
          certSlug: Certification.FoundationalCSharp
        });

        mocks.certClaimingUnavailable = false;

        // `flash.incomplete-steps` comes after the claiming check.
        expect(response.body).toMatchObject({
          response: { message: 'flash.incomplete-steps' }
        });
        expect(response.status).toBe(400);
      });

      // This has to be the last test since vi.mockRestore replaces the original
      // function with undefined when restoring a prisma function (for some
      // reason)
      test('should return 500 if db update fails', async () => {
        await fastifyTestInstance.prisma.user.updateMany({
          where: { email: defaultUserEmail },
          data: {
            completedChallenges: [
              { id: 'bd7158d8c442eddfaeb5bd18', completedDate: 123456789 },
              { id: '587d78af367417b2b2512b03', completedDate: 123456789 },
              { id: '587d78af367417b2b2512b04', completedDate: 123456789 },
              { id: '587d78b0367417b2b2512b05', completedDate: 123456789 },
              { id: 'bd7158d8c242eddfaeb5bd13', completedDate: 123456789 }
            ]
          }
        });

        vi.spyOn(fastifyTestInstance.prisma, 'user', 'get').mockReturnValue({
          ...fastifyTestInstance.prisma.user,
          update: vi.fn().mockRejectedValueOnce(new Error('test'))
        });

        const response = await superRequest('/certificate/verify', {
          method: 'PUT',
          setCookies
        }).send({
          certSlug: Certification.RespWebDesign
        });

        expect(response.body).toStrictEqual({
          message: 'flash.generic-error',
          type: 'danger'
        });
        expect(response.status).toBe(500);
      });
    });
  });
});

describe('createCertLookup', () => {
  let challenges: ReturnType<typeof getChallenges>;

  beforeAll(() => {
    // TODO: create a mock challenges array specific to these tests.
    challenges = getChallenges();
  });

  test('should create a lookup for all certifications', () => {
    const certLookup = createCertLookup(challenges);

    for (const cert of Object.values(Certification)) {
      const certData = certLookup[cert];
      expect(certData).toHaveProperty('id');
      expect(certData).toHaveProperty('tests');
      expect(certData).toHaveProperty('challengeType');
    }
  });

  test('each certification should have a unique challenge id', () => {
    const certLookup = createCertLookup(challenges);
    const ids = Object.values(certLookup)
      .map(({ id }) => id)
      .sort();
    const uniqueIds = Array.from(new Set(ids)).sort();
    expect(uniqueIds).toEqual(ids);
  });
});
