import React from 'react';
import { render } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { Certification } from '@freecodecamp/shared/config/certification-settings';
import { describe, expect, test, vi } from 'vitest';

import i18nTestConfig from '../../i18n/config-for-tests';
import translations from '../../i18n/locales/english/translations.json';
import { CertificateDisplay } from './show-certification';

// The shared mock renders the same children for every translation key, so these
// tests need the real translations.
vi.unmock('react-i18next');

i18nTestConfig.addResourceBundle(
  'en',
  'translations',
  translations,
  true,
  true
);

const certDate = new Date(2018, 7, 1);
const certURL =
  'https://freecodecamp.org/certification/certifieduser/responsive-web-design';

const renderWithI18n = (ui: React.ReactElement) =>
  render(<I18nextProvider i18n={i18nTestConfig}>{ui}</I18nextProvider>);

describe('<CertificateDisplay /> completion hours', () => {
  test('shows the completion hours on a legacy certificate', () => {
    const { container } = renderWithI18n(
      <CertificateDisplay
        certDate={certDate}
        certSlug={Certification.RespWebDesign}
        certTitle='Legacy Responsive Web Design V8'
        certURL={certURL}
        completionTime={300}
        displayName='Full Stack User'
      />
    );

    expect(container).toHaveTextContent(
      'representing approximately 300 hours of work'
    );
  });

  test.each([
    Certification.RespWebDesignV9,
    Certification.JsV9,
    Certification.FrontEndDevLibsV9,
    Certification.PythonV9,
    Certification.RelationalDbV9,
    Certification.BackEndDevApisV9,
    Certification.FullStackDeveloperV9
  ])('does not show completion hours on the %s certificate', certSlug => {
    const { container } = renderWithI18n(
      <CertificateDisplay
        certDate={certDate}
        certSlug={certSlug}
        certTitle='Exam Certification'
        certURL={`https://freecodecamp.org/certification/certifieduser/${certSlug}`}
        completionTime={300}
        displayName='Full Stack User'
      />
    );

    expect(container).not.toHaveTextContent('hours of work');
  });
});
