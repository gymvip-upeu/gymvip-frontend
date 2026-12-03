import { readServices, readSchedule, readJson, WEEK } from '../../domain/model/commercialProfile.js';

export function serializeSchedule(hours) {
  return JSON.stringify(Object.fromEntries(WEEK.map(([day]) => {
    const value = hours[day];
    return [day, value.closed ? 'Cerrado' : value.unrecognized || value.intervals.map(({ open, close }) => `${open} - ${close}`).join(' | ')];
  })));
}

/** Legacy JSON columns are a wire/storage detail, never a React form responsibility. */
export function commercialProfileFromDto(profile) {
  return {
    organizationId: profile.organizationId,
    slug: profile.slug || '', headline: profile.headline || '', tagline: profile.tagline || '', aboutText: profile.aboutText || '',
    services: readServices(profile.servicesJson, profile.amenitiesJson),
    hours: readSchedule(profile.scheduleJson),
    gallery: Array.isArray(readJson(profile.galleryUrlsJson, [])) ? readJson(profile.galleryUrlsJson, []).filter(url => typeof url === 'string') : [],
    locationReference: profile.locationReference || '', referencePlansJson: profile.referencePlansJson || '[]',
    contactWhatsapp: profile.contactWhatsapp || '', instagramHandle: profile.instagramHandle || '', websiteUrl: profile.websiteUrl || '',
    publishStatus: profile.publishStatus || 'BORRADOR',
    hasPublishedVersion: Boolean(profile.hasPublishedVersion || profile.publishStatus === 'PUBLICADO'),
  };
}

export function commercialProfileToDto(form, organizationId) {
  const { services, gallery, hours, organizationId: loadedOrganizationId, hasPublishedVersion: _published, ...data } = form;
  return {
    ...data,
    organizationId: organizationId || loadedOrganizationId || undefined,
    amenitiesJson: JSON.stringify(services.map(service => service.title.trim())),
    servicesJson: JSON.stringify(services.map(service => Object.fromEntries(Object.entries(service).map(([key, value]) => [key, value.trim()])))),
    galleryUrlsJson: JSON.stringify(gallery),
    scheduleJson: serializeSchedule(hours),
  };
}
