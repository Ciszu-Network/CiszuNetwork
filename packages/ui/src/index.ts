/**
 * Paquete de UI compartido para Ciszu Network
 *
 * Componentes reutilizables que siguen el sistema de diseño de Ciszu Network.
 */

// Componentes de Iconos (inline-first con fallback CDN)
export { Icon, IconButton, IconList, iconUtils, getIcon } from './Icon';
export type { IconProps, IconButtonProps, IconListProps } from './Icon';


// PWA: registrador de service worker (usar en los layouts de las 4 webs)
export { default as PwaRegister } from './PwaRegister';
// PDWA: botón inteligente "Instalar PDWA" (esquina inf-izq, detecta navegador,
// dismiss local, disclaimer por navegador + app nativa opcional)
export { default as InstallPdwaButton } from './InstallPdwaButton';
export { detectPdwaBrowser } from './InstallPdwaButton';
export type { InstallPdwaButtonProps, PdwaBrowserInfo, BrowserId } from './InstallPdwaButton';
// FabStack: sistema de botones flotantes apilados (coordina PDWA + FeedbackFab)
export {
  FabStackProvider,
  useFabStack,
  useFabRestore,
  restoreFabButtons,
  FabRestore,
  FAB_BASE_BOTTOM,
  FAB_GAP,
} from './FabStack';
// FabDismissHint: aviso al cerrar un FAB con contador de 3s y reactivación
export { default as FabDismissHint } from './FabDismissHint';
export type { FabDismissHintProps } from './FabDismissHint';
// Alias retro-compat (deprecated, usar InstallPdwaButton)
export { default as InstallPwaButton } from './InstallPdwaButton';
// AntiCopyGuard: refuerzo de comportamiento del sistema anti-copy global
export { default as AntiCopyGuard } from './AntiCopyGuard';
// CloudflareGuard: guard de acceso con Turnstile (compartido entre las webs)
export { default as CloudflareGuard } from './CloudflareGuard';
export type { CloudflareGuardProps } from './CloudflareGuard';
// AdBlockerGuard: detección de adblockers + concienciación (modal de bloqueo)
export { default as AdBlockerGuard } from './AdBlockerGuard';
export type { AdBlockerGuardProps } from './AdBlockerGuard';
// AdStatusNotice: aviso dinámico del estado real de los anuncios (AdSense)
export { default as AdStatusNotice } from './AdStatusNotice';
// Sistema de Formatos: imagen Capa 4 -> Capa 3 con fallback en cadena
export { default as SmartImage } from './SmartImage';
export type { SmartImageProps } from './SmartImage';
// Avatar de perfil con fallback al icono de usuario invitado si la imagen falla
export { default as ProfileAvatar, GuestAvatarIcon } from './ProfileAvatar';
export type { ProfileAvatarProps } from './ProfileAvatar';
// Analíticas: PostHog (product analytics compartido; NO pisa Cloudflare Web Analytics)
export { default as PostHogAnalytics, captureEvent } from './PostHogAnalytics';
// Analíticas: Google Analytics 4 (GA4, gtag.js) + eventos de anuncios
export { default as GoogleAnalytics, trackEvent, setGaUserId } from './GoogleAnalytics';
export type { GoogleAnalyticsProps } from './GoogleAnalytics';
// Google: scripts estáticos (GTM + GA4 + AdSense) renderizados en SSR para crawlers/verificación
export { GoogleScripts } from './GoogleScripts';
// Guards de comportamiento: aviso de redirección (azul) + acciones no recuperables (rojo)
export { RedirectGuard, ActivityGuardProvider, useActivityGuard } from './BehaviorGuards';
// Anuncios: sistema de ads de Ciszu Network (intrusivos, particulares, recompensa, opcionales)
export { AdsProvider, useAds, useAdsSafe, AdFloat, AdPill, DEFAULT_AD_CATALOG } from './Ads';
export type { AdConfig, AdType, AdContent, AdsProviderProps, AdFloatProps, AdPillProps } from './Ads';
// Legal: enlace a la versión completa de las bases legales (ciszunetwork)
export { LegalCiszuLink } from './LegalCiszuLink';
export type { LegalCiszuLinkProps } from './LegalCiszuLink';
// Ciszugamens: isotipo oficial de la comunidad (botones Discord Server)
export { default as CiszugamensLogo } from './CiszugamensLogo';
export type { CiszugamensLogoProps } from './CiszugamensLogo';
// GlobalAdvisor: sistema de mensajes globales del admin (GLOBAL_ADVISOR_SYSTEM, TODO #3)
export { default as GlobalAdvisor } from './GlobalAdvisor';
export type { GlobalAdvisorProps, Announcement } from './GlobalAdvisor';

// Debug/beta testing por whitelist (local-only placeholders, analytics, cheats)
export { DebugProvider, useDebugMode } from './debug/DebugProvider';
export { LocalDevDisclaimer } from './LocalDevDisclaimer';
export { DebugDock, DebugTag } from './debug/DebugDock';
export type {
  DebugSite,
  DebugFeature,
  DebugRole,
  DebugStaff,
  DebugAccountLink,
  DebugPlaceholder,
  DebugStatus,
} from './debug/types';
// Consentimiento de cookies: helpers + hook reactivo + guard script para layouts
export {
  getCookieConsent,
  setCookieConsent,
  clearCookieConsent,
  useCookieConsent,
  isCookieConsentRejected,
  isCookieConsentAccepted,
  COOKIE_CONSENT_GUARD_JS,
  COOKIE_CONSENT_KEY,
  COOKIE_CONSENT_EVENT,
} from './cookieConsent';
export type { CookieConsent } from './cookieConsent';
// Toast: sistema de notificación unificado (stack centrado inferior, colores por tipo)
export { default as ToastProvider, useToast, useToastOptional } from './Toast';
// Portal de overlays globales: dentro de [data-play-root] en modo juego/fullscreen
export { useOverlayPortalTarget, resolveOverlayRoot, isPlayOverlayTarget } from './overlayRoot';
export type { ToastProviderProps, ToastType, ToastData, ToastContextValue } from './Toast';
// Atoms portados desde los proyectos (librería de componentes reales)
export { default as Button } from './Button';
export type { ButtonProps } from './Button';
export { default as RichText } from './RichText';
export type { RichPart, RichTextProps } from './RichText';
export { default as VinylDisc } from './VinylDisc';
export type { VinylDiscProps } from './VinylDisc';
export { default as ScrollSpy } from './ScrollSpy';
export type { ScrollSpyItem } from './ScrollSpy';
// ScrollNavButton: flechas flotantes ir-arriba/ir-abajo (compartido entre footers)
export { default as ScrollNavButton } from './ScrollNavButton';
export type { ScrollNavButtonProps } from './ScrollNavButton';
export { default as FlagIcon, CURRENCY_FLAG, currencyFlag } from './FlagIcon';
export { IconSelect } from './IconSelect';
export { DeviceIcon, detectDeviceKind } from './DeviceIcon';
export type { DeviceKind } from './DeviceIcon';
export type { IconSelectOption, IconSelectProps } from './IconSelect';
export { default as SocialIcon, SOCIAL_COLORS, socialInk } from './SocialIcon';
export type { SocialPlatform } from './SocialIcon';
export { default as ZoomWarning, useZoomStatus, dismissZoomWarning, isZoomWarningActive } from './ZoomWarning';
export type { ZoomState, ZoomStatus } from './ZoomWarning';
// Sistema de disclaimers: stack global apilable que se adapta al header (full/island)
export {
  DisclaimerProvider,
  DisclaimerStack,
  DisclaimerDebug,
  GlobalDisclaimer,
  useDisclaimer,
  useHeaderMode,
  useHeaderChromeActive,
  publishHeaderMode,
} from './Disclaimer';
export type {
  DisclaimerItem,
  DisclaimerKind,
  HeaderMode,
  DisclaimerStackProps,
  DebugDisclaimer,
  GlobalDisclaimerProps,
  DisclaimerAction,
} from './Disclaimer';
// CopyWithButton: botón de copiar junto a contenido copiable (sistema anti-copy)
export { default as CopyWithButton, copyText } from './CopyWithButton';
export type { CopyWithButtonProps } from './CopyWithButton';
// Ko-fi: widget iframe OFICIAL (KoFiEmbed) + panel con el embed (KoFiPanel) +
// overlay flotante opcional (KoFiOverlay).
export { default as KoFiPanel, type KoFiPanelProps } from './KoFiPanel';
export { default as KoFiOverlay, type KoFiOverlayProps } from './KoFiOverlay';
export { default as KoFiEmbed, type KoFiEmbedProps } from './KoFiEmbed';
// Recargas voluntarias de la UI (tema/idioma/cookies): evitan que los guards
// (p. ej. AdBlockerGuard) vuelvan a aparecer tras una acción del usuario.
export {
  markVoluntaryReload,
  consumeVoluntaryReload,
  reloadPage,
  VOLUNTARY_RELOAD_KEY,
} from './appReload';
// InfoBlocks: bloques compartidos de las páginas de información (about/team/
// help/faq/information) para que las 4 webs tengan la misma estructura.
export { InfoHero, InfoLinkGrid, InfoCardGrid, InfoAccordion, InfoSteps, InfoCtaRow } from './InfoBlocks';
export type {
  InfoTheme,
  InfoHeroProps,
  InfoLinkItem,
  InfoLinkGroup,
  InfoLinkGridProps,
  InfoCardItem,
  InfoCardGridProps,
  InfoAccordionItem,
  InfoStepGroup,
  InfoCta,
} from './InfoBlocks';
// InfoFaqExplorer: FAQ interactiva (buscador en vivo + chips por categoría +
// acordeón con acento e icono por categoría) para las páginas /faq.
export { InfoFaqExplorer } from './InfoFaq';
export type {
  InfoFaqExplorerProps,
  InfoFaqCategory,
  InfoFaqItem,
  InfoFaqCopy,
} from './InfoFaq';
// InfoHelpExplorer: centro de ayuda interactivo (buscador en vivo + chips por
// categoría + grid de tarjetas + modal central con detalle/pasos/CTA) para las
// páginas /help.
export { InfoHelpExplorer } from './InfoHelp';
export type {
  InfoHelpExplorerProps,
  InfoHelpCategory,
  InfoHelpCard,
  InfoHelpCopy,
} from './InfoHelp';
// LegalDocument + CreditsRoll: bloques compartidos para las páginas legales
// (policy/rules/license/guidelines) y de créditos, con la estructura de
// MuzicMania (hero + documento de artículos + firma / roll de créditos).
export { LegalDocument, CreditsRoll } from './LegalDocument';
export type {
  LegalArticle,
  LegalDocumentProps,
  LegalOfficialLink,
  CreditEntry,
  CreditSection,
  CreditsRollProps,
} from './LegalDocument';
// Radix UI primitives: Modal accesible (Dialog con focus trap + teclado)
export { default as Modal } from './Modal';
export type { ModalProps } from './Modal';
// Auth CISZU ID (LOGIN_REGISTER_PROTOCOLS): componentes compartidos de login/registro
export { default as AuthField } from './auth/AuthField';
export type { AuthFieldProps } from './auth/AuthField';
export { markIntentionalExit, isIntentionalExit, clearIntentionalExit } from './auth/intentionalExit';
export { performLogout } from './auth/logout';
export type { LogoutClient, LogoutOptions } from './auth/logout';
export { default as PasswordStrengthBar, evaluatePassword, MIN_ACCEPTABLE_SCORE, MAX_SCORE } from './auth/PasswordStrengthBar';
export { passwordMeetsMinimum } from './auth/passwordPolicy';
export { default as OAuthProviders, OAuthProviderButton, GoogleIcon, MicrosoftIcon, DiscordIcon } from './auth/OAuthProviders';
export type { OAuthProvidersProps, OAuthProviderButtonProps } from './auth/OAuthProviders';
export { default as CiszuIdBrand, BrandX } from './auth/CiszuIdBrand';
export type { CiszuIdBrandProps } from './auth/CiszuIdBrand';
export { default as AuthSecondaryActions } from './auth/AuthSecondaryActions';
export type { AuthSecondaryActionsProps } from './auth/AuthSecondaryActions';
export { default as AuthBenefitsPanel } from './auth/AuthBenefits';
export type { AuthBenefitsPanelProps, AuthBenefit } from './auth/AuthBenefits';
// reCAPTCHA v2 + v3 en formularios de auth (widget visible + token invisible)
export { default as RecaptchaGate, loadRecaptcha } from './auth/RecaptchaGate';
export type { RecaptchaGateProps } from './auth/RecaptchaGate';
// Recuperación de contraseña: aviso de enlace inválido/expirado + recordatorio de un solo uso
export {
  default as RecoveryNotice,
  RecoveryOneUseNotice,
  WarningTriangleIcon,
  VerifiedShieldIcon,
} from './auth/RecoveryNotice';
export type { RecoveryNoticeProps, RecoveryNoticeTone } from './auth/RecoveryNotice';
// 2FA por email: pantalla de clave temporal C-123 434 con caducidad y reenvíos
export {
  default as AuthCodePanel,
  formatAuthCodeInput,
  isAuthCodeComplete,
  useCountdown,
} from './auth/AuthCodePanel';
export type { AuthCodePanelProps, AuthCodePanelState } from './auth/AuthCodePanel';
// 2FA por email: pantalla completa lista para conectar a /api/auth/2fa
export { default as TwoFactorGate } from './auth/TwoFactorGate';
export type { TwoFactorGateProps } from './auth/TwoFactorGate';
export { default as SupabaseEmailOtpPanel } from './auth/SupabaseEmailOtpPanel';
export type { SupabaseEmailOtpPanelProps } from './auth/SupabaseEmailOtpPanel';
export { default as MfaGate } from './auth/MfaGate';
export type { MfaGateProps } from './auth/MfaGate';
export { default as MfaSection } from './auth/MfaSection';
export { default as ApiTokensSection } from './auth/ApiTokensSection';
export type { ApiTokensSectionProps } from './auth/ApiTokensSection';
export { useSecurityGate, SecurityVerificationModal } from './auth/SecurityVerification';
export type { SecurityVerificationModalProps } from './auth/SecurityVerification';
export {
  SECURITY_FACTORS,
  SECURITY_FACTOR_META,
  SECURITY_FACTOR_TIER,
  SECURITY_IMPORTANCE_META,
  allowedSecurityFactors,
  clampSecurityImportance,
} from './auth/securityLevels';
export type { SecurityFactor, SecurityImportance } from './auth/securityLevels';
export { detectWebAuthnCapabilities, describeWebAuthnError } from './auth/webauthnSupport';
export type { WebAuthnCapabilities } from './auth/webauthnSupport';
export type { MfaSectionProps } from './auth/MfaSection';
export { createRememberStorage, isRememberEnabled, setRememberEnabled, getRememberPreference } from './auth/rememberSession';
export { default as CiszuCheckbox, SITE_CHECKBOX_THEMES } from './auth/CiszuCheckbox';
export type { CiszuCheckboxProps } from './auth/CiszuCheckbox';
export { default as RememberSessionCheckbox } from './auth/RememberSessionCheckbox';
export type { RememberSessionCheckboxProps } from './auth/RememberSessionCheckbox';
// Aviso de sanciones activas (ban/mute) para la cuenta afectada
export { default as SanctionNotice } from './auth/SanctionNotice';
export { checkAccountDeletionGate } from './auth/accountDeletionGate';
export type { AccountDeletionGateResult, AccountDeletionGateSupabase } from './auth/accountDeletionGate';
export type { SanctionNoticeProps, SanctionNoticeSupabase } from './auth/SanctionNotice';
// Configuración de cuenta compartida: dashboard moderno con sidebar + secciones
export { default as AccountSettingsPanel, default as SettingsDashboard } from './auth/SettingsDashboard';
export type { SettingsDashboardProps, SettingsTab } from './auth/SettingsDashboard';
export { AccountSettingsSections } from './auth/AccountSettingsPanel';
export { AccountStatusPanel } from './auth/AccountStatusPanel';
export { SanctionAppeal } from './auth/SanctionAppeal';
export { VideoVoicePanel } from './auth/VideoVoicePanel';
export type { AccountSettingsPanelProps, AccountSettingsSupabase, AccountSettingsView } from './auth/AccountSettingsPanel';
export { default as PreferencesModal } from './auth/PreferencesModal';
export type { PreferencesModalProps } from './auth/PreferencesModal';
// LanguagesModal: selector de idioma en modal centrado (preferencias locales, misma lista que el hamburguesa)
export { default as LanguagesModal } from './auth/LanguagesModal';
export type { LanguagesModalProps, LanguageOption } from './auth/LanguagesModal';
// Idioma: lista CANÓNICA compartida de idiomas (4 disponibles + bloqueados)
export {
  LANGUAGE_OPTIONS,
  AVAILABLE_LANG_CODES,
  isLangAvailable,
  getLangLabel,
  LANG_BLOCKED_MESSAGE,
} from './auth/languages';
export type { LangCode } from './auth/languages';
export type { PostHogAnalyticsProps } from './PostHogAnalytics';
// Re-exportar desde @ciszunetwork/cdn para conveniencia
export {
  resolveIcon,
  resolveAssetPath,
  assetResolver,
  cdnUrl,
  CDN_CONFIG,
  resolveDelivery,
  deliveryVariants,
} from '@ciszunetwork/cdn';
export type {
  IconStyle,
  IconFormat,
  ResolveOptions,
  AssetType,
} from '@ciszunetwork/cdn';

// Changelog: likes locales del registro de cambios (persistidos en localStorage)
export { useChangelogLikes, CHANGELOG_LIKES_KEY } from './useChangelogLikes';
export type { UseChangelogLikesResult } from './useChangelogLikes';
export { usePublishedChangelogs } from './usePublishedChangelogs';
export type {
  ChangelogSite,
  PublishedChangelogRow,
  UsePublishedChangelogsResult,
} from './usePublishedChangelogs';

export { default as EcosystemSection } from './EcosystemSection';
export type { EcosystemSectionProps } from './EcosystemSection';

export { default as Ac3Section } from './Ac3Section';
export type { Ac3SectionProps } from './Ac3Section';

export { SiteSearch } from './SiteSearch';
export type { SiteSearchProps, SearchPageItem, SearchUserItem } from './SiteSearch';

export { SupportPolicy } from './SupportPolicy';
export type { SupportPolicyProps } from './SupportPolicy';

export { ContactForm } from './ContactForm';
export type { ContactFormProps } from './ContactForm';
export { COUNTRIES, countryByCode, countryLabel, detectDeviceLabel } from './countries';
export type { CountryOption } from './countries';
export { CountrySelect } from './CountrySelect';
export type { CountrySelectProps } from './CountrySelect';
export { SupportInbox } from './SupportInbox';
export type { SupportInboxProps, SupportTicket, SupportMessage, SupportProfile } from './SupportInbox';
export { PresenceBadge } from './PresenceBadge';
export type { PresenceBadgeProps, PresenceStatus, PresenceDevice, PresenceClient } from './PresenceBadge';
export { ProfileFrame, PROFILE_FRAMES, profileFrameGradient, DEFAULT_PROFILE_FRAME_ID, isPremiumProfileFrame, ANIMATED_PROFILE_FRAMES } from './ProfileFrame';
export type { ProfileFrameProps, ProfileFrameId } from './ProfileFrame';
export { ProfileName } from './ProfileName';
export type { ProfileNameProps } from './ProfileName';
export { ProfileTitle, PROFILE_TITLES, EARNED_LABEL_SKINS, STAFF_LABEL_SKINS, STREAK_LABEL_SKINS, DEFAULT_LABEL_SKIN_ID, getProfileTitle } from './ProfileTitle';
export type { ProfileTitleProps, ProfileTitleId, ProfileTitleStyle, ProfileTitleDef } from './ProfileTitle';
export { PresenceControl } from './PresenceControl';
export type { PresenceControlProps } from './PresenceControl';
export {
  isLauncherEntry,
  isLauncherRuntime,
  isLauncherEmbedded,
  isLauncherEmbedBridge,
  preserveEmbedUrl,
  postLauncherMessage,
  notifyEmbedBlocked,
  isForbiddenEmbedPath,
  EMBED_SESSION_KEY,
  EMBED_LAUNCHER_SESSION_KEY,
  isInternalMuzicmaniaUrl,
  notifyLauncherProfile,
} from './launcherEntry';

export { BillingPanel } from './BillingPanel';
export type { BillingPanelProps } from './BillingPanel';

export { PaymentTrustBadges } from './PaymentTrustBadges';
export type { PaymentTrustBadgesProps } from './PaymentTrustBadges';
export { PageFeedback, isPageFeedbackPath, PAGE_FEEDBACK_PREFIXES } from './PageFeedback';
export type { PageFeedbackProps, PageFeedbackWebsite } from './PageFeedback';
export { PromoRedeemCard } from './promo/PromoRedeemCard';
export type { PromoRedeemCardProps } from './promo/PromoRedeemCard';
export { PromoCodeCard } from './promo/PromoCodeCard';
export type { PromoCodeCardProps } from './promo/PromoCodeCard';
export { SecretBounceOverlay } from './promo/SecretBounceOverlay';
export type { SecretBounceOverlayProps } from './promo/SecretBounceOverlay';
export { PromoCreatorCodeBox } from './promo/PromoCreatorCodeBox';
export type { PromoCreatorCodeBoxProps } from './promo/PromoCreatorCodeBox';
export { CreatorCodeRequestCard } from './promo/CreatorCodeRequestCard';
export { SupportTicketForm } from './SupportTicketForm';
export type { SupportTicketFormProps } from './SupportTicketForm';
export type { CreatorCodeRequestCardProps } from './promo/CreatorCodeRequestCard';
export { PromoStaffPanel } from './promo/PromoStaffPanel';
export type { PromoStaffPanelProps } from './promo/PromoStaffPanel';
export { DiscountStaffPanel } from './promo/DiscountStaffPanel';
export type { DiscountStaffPanelProps } from './promo/DiscountStaffPanel';

export { useHobbyBlock, HobbyGate } from './hobby/HobbyBlock';
export type { HobbyConfig, HobbyFeature } from './hobby/HobbyBlock';
// Site routing: proveedor activo multi-PaaS y enlaces dinámicos
export { useSiteRouting } from './routing/SiteRouting';
export type { SiteRoutingResponse } from './routing/SiteRouting';

export {
  useSmartSave,
  SmartSaveDock,
  SmartSaveGuardModal,
  SmartSaveConfirmModal,
  SmartSaveGuardProvider,
  useSmartSaveLeaveGuard,
} from './smartSave/SmartSave';
export type {
  SmartSaveOptions,
  SmartSaveState,
  SmartSaveStatus,
  SmartSaveDockProps,
  SmartSaveGuardModalProps,
  SmartSaveConfirmModalProps,
  SmartSaveGuardProviderProps,
} from './smartSave/SmartSave';

export { PublicProfileView } from './PublicProfileView';
export type { PublicProfileData, PublicProfileViewProps } from './PublicProfileView';
export { BookPager, default as BookPagerDefault } from './BookPager';
export type { BookPagerProps } from './BookPager';
export { TelemetryTracker, TelemetryPreference, trackWebEvent, setWebTelemetryEnabled, isWebTelemetryEnabled } from './TelemetryTracker';


export { default as StaffDock } from './auth/StaffDock';
export { default as AuthPendingGuard } from './auth/AuthPendingGuard';

export { SeasonProvider, useSeason } from './season/SeasonProvider';
export { SeasonDecorations } from './season/SeasonDecorations';
export { SeasonDivider } from './season/SeasonDivider';
export type { SeasonDividerProps } from './season/SeasonDivider';
export { SeasonLogo, seasonLogoPath, baseSeasonLogoPath } from './season/SeasonLogo';
export type { SeasonBrand, SeasonLogoKind, SeasonLogoVariant } from './season/SeasonLogo';
export { SeasonInfoSection } from './season/SeasonInfoSection';
export { SEASON_CORES, getActiveSeasonCore, getSeasonCoreBySlug, localizedSeasonText } from './season/seasonData';
export type { SeasonCore, ActiveSeasonCore } from './season/seasonData';

export { getMobileAppRuntime, isMobileApp, isMobileBrowser, detectUaPlatform, getMobileDeviceId, invokeMobileNative, openInAppBrowser, shareContent, requestNativeReview, getMobileAppVersionLabel } from './mobileApp';
export type { MobileAppRuntime, MobilePlatform, MobileDeviceType, MobileBrowserDetail, SharePayload } from './mobileApp';

export { MuzicmaniaStaffPanel } from './staff/MuzicmaniaStaffPanel';
export type { MuzicmaniaStaffPanelProps } from './staff/MuzicmaniaStaffPanel';

export { InfoEcosystem2027 } from './info/InfoEcosystem2027';
export type { InfoEcosystemSite } from './info/InfoEcosystem2027';
