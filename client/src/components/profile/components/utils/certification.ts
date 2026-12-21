import { Certification } from '@freecodecamp/shared/config/certification-settings';
import { User } from '../../../../redux/prop-types';

export const getCertifications = (user: User) => {
  const {
    isA2EnglishCert,
    isB1EnglishCert,
    isBackEndDevApisCertV9,
    isRespWebDesignCert,
    isRespWebDesignCertV9,
    is2018DataVisCert,
    isFrontEndLibsCert,
    isFrontEndLibsCertV9,
    isJavascriptCertV9,
    isJsAlgoDataStructCert,
    isApisMicroservicesCert,
    isInfosecQaCert,
    isPyFundamentalsCert,
    isAlgoDataStructPyCert,
    isHtmlCssJsCert,
    isPythonCertV9,
    isQaCertV7,
    isInfosecCertV7,
    isFrontEndCert,
    isBackEndCert,
    isDataVisCert,
    isFullStackCert,
    isSciCompPyCertV7,
    isDataAnalysisPyCertV7,
    isMachineLearningPyCertV7,
    isRelationalDatabaseCertV8,
    isRelationalDatabaseCertV9,
    isCollegeAlgebraPyCertV8,
    isFoundationalCSharpCertV8,
    isJsAlgoDataStructCertV8
  } = user;

  return {
    hasModernCert:
      isA2EnglishCert ||
      isB1EnglishCert ||
      isPyFundamentalsCert ||
      isAlgoDataStructPyCert ||
      isHtmlCssJsCert ||
      isFrontEndLibsCertV9 ||
      isFoundationalCSharpCertV8 ||
      isRelationalDatabaseCertV9 ||
      isBackEndDevApisCertV9,
    hasLegacyCert:
      isFrontEndCert ||
      isJsAlgoDataStructCert ||
      isBackEndCert ||
      isDataVisCert ||
      isInfosecQaCert ||
      isRespWebDesignCert ||
      is2018DataVisCert ||
      isFrontEndLibsCert ||
      isApisMicroservicesCert ||
      isRespWebDesignCertV9 ||
      isJavascriptCertV9 ||
      isPythonCertV9 ||
      isQaCertV7 ||
      isInfosecCertV7 ||
      isFullStackCert ||
      isSciCompPyCertV7 ||
      isDataAnalysisPyCertV7 ||
      isMachineLearningPyCertV7 ||
      isRelationalDatabaseCertV8 ||
      isCollegeAlgebraPyCertV8 ||
      isJsAlgoDataStructCertV8,
    isFullStackCert,
    currentCerts: [
      {
        show: isA2EnglishCert,
        title: 'A2 English for Developers Certification',
        certSlug: Certification.A2English
      },
      {
        show: isB1EnglishCert,
        title: 'B1 English for Developers Certification',
        certSlug: Certification.B1English
      },
      {
        show: isFrontEndLibsCertV9,
        title: 'Front End Developer Libraries Certification',
        certSlug: Certification.FrontEndDevLibsV9
      },
      {
        show: isFoundationalCSharpCertV8,
        title: 'Foundational C# with Microsoft Certification',
        certSlug: Certification.FoundationalCSharp
      },
      {
        show: isPyFundamentalsCert,
        title: 'Python Programming Fundamentals Certification',
        certSlug: Certification.PythonProgrammingFundamentals
      },
      {
        show: isAlgoDataStructPyCert,
        title: 'Data Structures and Algorithms with Python Certification',
        certSlug: Certification.AlgorithmsAndDataStructures
      },
      {
        show: isHtmlCssJsCert,
        title: 'Web Design with HTML, CSS, and JavaScript Certification',
        certSlug: Certification.HtmlCssJavascript
      },
      {
        show: isRelationalDatabaseCertV9,
        title: 'Relational Database Certification',
        certSlug: Certification.RelationalDbV9
      },
      {
        show: isBackEndDevApisCertV9,
        title: 'Back-End Development and APIs Certification',
        certSlug: Certification.BackEndDevApisV9
      }
    ],
    legacyCerts: [
      {
        show: isRespWebDesignCertV9,
        title: 'Responsive Web Design Certification',
        certSlug: Certification.RespWebDesignV9
      },
      {
        show: isJavascriptCertV9,
        title: 'JavaScript Certification',
        certSlug: Certification.JsV9
      },
      {
        show: isPythonCertV9,
        title: 'Python Certification',
        certSlug: Certification.PythonV9
      },
      {
        show: isRespWebDesignCert,
        title: 'Legacy Responsive Web Design V8 Certification',
        certSlug: Certification.RespWebDesign
      },
      {
        show: isJsAlgoDataStructCertV8,
        title:
          'Legacy JavaScript Algorithms and Data Structures V8 Certification',
        certSlug: Certification.JsAlgoDataStructNew
      },
      {
        show: isFrontEndLibsCert,
        title: 'Front-End Development Libraries V8 Certification',
        certSlug: Certification.FrontEndDevLibs
      },
      {
        show: is2018DataVisCert,
        title: 'Data Visualization V8 Certification',
        certSlug: Certification.DataVis
      },
      {
        show: isRelationalDatabaseCertV8,
        title: 'Relational Database V8 Certification',
        certSlug: Certification.RelationalDb
      },
      {
        show: isApisMicroservicesCert,
        title: 'Back-End Development and APIs V8 Certification',
        certSlug: Certification.BackEndDevApis
      },
      {
        show: isQaCertV7,
        title: 'Quality Assurance Certification',
        certSlug: Certification.QualityAssurance
      },
      {
        show: isSciCompPyCertV7,
        title: 'Scientific Computing with Python Certification',
        certSlug: Certification.SciCompPy
      },
      {
        show: isDataAnalysisPyCertV7,
        title: 'Data Analysis with Python Certification',
        certSlug: Certification.DataAnalysisPy
      },
      {
        show: isInfosecCertV7,
        title: 'Information Security Certification',
        certSlug: Certification.InfoSec
      },
      {
        show: isMachineLearningPyCertV7,
        title: 'Machine Learning with Python Certification',
        certSlug: Certification.MachineLearningPy
      },
      {
        show: isCollegeAlgebraPyCertV8,
        title: 'College Algebra with Python Certification',
        certSlug: Certification.CollegeAlgebraPy
      },
      {
        show: isFrontEndCert,
        title: 'Front-End Certification',
        certSlug: Certification.LegacyFrontEnd
      },
      {
        show: isJsAlgoDataStructCert,
        title:
          'Legacy JavaScript Algorithms and Data Structures V7 Certification',
        certSlug: Certification.JsAlgoDataStruct
      },
      {
        show: isBackEndCert,
        title: 'Back-End Certification',
        certSlug: Certification.LegacyBackEnd
      },
      {
        show: isDataVisCert,
        title: 'Data Visualization Certification',
        certSlug: Certification.LegacyDataVis
      },
      {
        show: isInfosecQaCert,
        title: 'Information Security and Quality Assurance Certification',
        // Keep the current public profile cert slug
        certSlug: Certification.LegacyInfoSecQa
      },
      {
        show: isFullStackCert,
        title: 'Full-Stack Certification',
        // Keep the current public profile cert slug
        certSlug: Certification.LegacyFullStack
      }
    ]
  };
};
