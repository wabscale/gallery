import { useEffect, useRef, useState } from 'react';
import { galleriesAPI, siteAPI } from '../../services/api';
import { useSite, isPreviewFrame } from '../SiteContext';
import { enabledSections } from '../layout/sections';
import Banner from './banner/Banner';
import FeaturedSection from './galleries/FeaturedSection';
import GalleriesSection from './galleries/GalleriesSection';
import AboutSection from './content/AboutSection';
import ServicesSection from './content/ServicesSection';
import TestimonialsSection from './content/TestimonialsSection';
import ContactSection from './content/ContactSection';
import StickyContactBar from './StickyContactBar';
import { usePageMeta } from '../meta/usePageMeta';
import { useHashScroll } from './useHashScroll';

const usePublicGalleries = () => {
  const [galleries, setGalleries] = useState([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    galleriesAPI.listPublic()
      .then((response) => setGalleries(response.data))
      .finally(() => setLoading(false));
  }, []);
  return { galleries, loading };
};

// One landing view per page load (StrictMode mounts effects twice in dev).
const useTrackLanding = () => {
  const tracked = useRef(false);
  useEffect(() => {
    if (tracked.current || isPreviewFrame()) return;
    tracked.current = true;
    siteAPI.trackLanding();
  }, []);
};

const renderSection = (id, { galleries, loading }) => {
  switch (id) {
    case 'featured':
      return <FeaturedSection key={id} galleries={galleries} />;
    case 'galleries':
      return <GalleriesSection key={id} galleries={galleries} loading={loading} />;
    case 'about':
      return <AboutSection key={id} />;
    case 'services':
      return <ServicesSection key={id} />;
    case 'testimonials':
      return <TestimonialsSection key={id} />;
    case 'contact':
      return <ContactSection key={id} />;
    default:
      return null;
  }
};

// The organization's home page: banner, then its sections in the
// configured order. Sections without content are skipped.
const Landing = () => {
  const { site } = useSite();
  const data = usePublicGalleries();
  useTrackLanding();
  useHashScroll(!data.loading);
  usePageMeta(site, { description: site.settings.banner.subheading || undefined });
  const banner = site.settings.banner;

  return (
    <>
      {banner.enabled && <Banner banner={banner} slides={site.banner_slides} />}
      {enabledSections(site).map((id) => renderSection(id, data))}
      <StickyContactBar />
    </>
  );
};

export default Landing;
