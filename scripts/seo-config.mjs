export const SITE_URL = "https://globalmarco.com";

export const ORG_INFO = {
  name: "GlobalMarco",
  url: `${SITE_URL}/`,
  logo: `${SITE_URL}/assets/img/logo-globalmarco-icon.svg`,
  defaultImage: `${SITE_URL}/assets/img/hero-main.webp`,
  email: "info@globalmarco.com",
  telephone: "+1-661-451-2161",
  address: {
    "@type": "PostalAddress",
    streetAddress: "44538 15th St E Suite 5",
    addressLocality: "Lancaster",
    addressRegion: "CA",
    postalCode: "93535",
    addressCountry: "US",
  },
};

export const NOINDEX_EXACT = new Set([
  "404.html",
  "search/index.html",
  "index-2/index.html",
]);

export const NOINDEX_PREFIXES = [
  "ai-development-automation/",
  "custom-software-development/",
  "erp-crm-development-services/",
  "mobile-app-development/",
  "web-development/",
];

export const REDIRECT_TARGETS = {
  "ai-development-automation": "/services/ai-development-automation/",
  "custom-software-development": "/services/custom-software-development/",
  "erp-crm-development-services": "/services/erp-crm-development-services/",
  "mobile-app-development": "/services/mobile-app-development/",
};

export const PAGE_OVERRIDES = {
  "index.html": {
    title: "GlobalMarco | Verified B2B Email Lists & Software Services",
    description:
      "GlobalMarco delivers verified B2B email lists, industry mailing databases, and custom software development services to grow your sales pipeline worldwide.",
    ogTitle: "GlobalMarco | Verified B2B Email Lists & Software Services",
    ogImage: `${SITE_URL}/assets/img/hero-main.webp`,
    pageType: "WebPage",
  },
  "About-Us/index.html": {
    title: "About GlobalMarco | Verified B2B Data & Software Partner",
    description:
      "Learn how GlobalMarco curates, verifies, and updates industry-specific B2B email databases and custom software solutions to improve sales ROI.",
    pageType: "AboutPage",
  },
  "Contact-us/index.html": {
    title: "Contact GlobalMarco | Request Verified B2B Email Lists",
    description:
      "Contact GlobalMarco in Lancaster, CA for customized B2B email lists, mailing databases, or software quotes. Call +1 661-451-2161 or email info@globalmarco.com.",
    pageType: "ContactPage",
  },
  "Pay-Now/index.html": {
    title: "Pay Now Online | Secure Invoice Payments | GlobalMarco",
    description:
      "Complete your GlobalMarco invoice payment securely via PayPal or QR code for B2B email list services and custom software development projects.",
    pageType: "WebPage",
  },
  "browse-data-cards/index.html": {
    title: "Browse B2B Data Cards & Industry Lists | GlobalMarco",
    description:
      "Explore GlobalMarco B2B data cards by industry, including healthcare, finance, automotive, education, aviation, real estate, and IT decision-makers.",
    pageType: "CollectionPage",
  },
  "privacy-policy/index.html": {
    title: "Privacy Policy | Data Protection & Usage | GlobalMarco",
    description:
      "Read the GlobalMarco Privacy Policy to understand how we collect, verify, protect, and manage business contact information and customer enquiries.",
    keywords: "privacy policy, data protection, GlobalMarco privacy, B2B data compliance",
    pageType: "WebPage",
  },
  "terms-and-conditions/index.html": {
    title: "Terms and Conditions | Service Policies | GlobalMarco",
    description:
      "Review GlobalMarco Terms and Conditions governing B2B email database purchases, data replacement guarantees, website usage, and service agreements.",
    pageType: "WebPage",
  },
  "fortune-contacts-reviews/index.html": {
    title: "GlobalMarco Client Reviews & Testimonials | GlobalMarco",
    description:
      "Read verified client feedback and reviews of GlobalMarco B2B email list accuracy, custom mailing databases, and responsive customer support.",
    pageType: "WebPage",
  },
  "blog/index.html": {
    title: "B2B Email Marketing & Lead Generation Blog | GlobalMarco",
    description:
      "Read practical GlobalMarco guides on B2B email marketing, targeted mailing databases, healthcare outreach, real estate leads, and industry data growth.",
    nextUrl: `${SITE_URL}/blog2/`,
    pageType: "Blog",
  },
  "blog2/index.html": {
    title: "B2B Email Marketing Blog — Page 2 | GlobalMarco",
    description:
      "Continue reading GlobalMarco articles on property management email databases, real estate mailing lists, and high-converting B2B outreach strategies.",
    prevUrl: `${SITE_URL}/blog/`,
    h1Override: "Blog — Page 2",
    pageType: "Blog",
  },
  "finance-more-industries/index.html": {
    title: "Finance Industry Email Lists Directory | GlobalMarco",
    description:
      "Access verified finance industry email lists including banking, credit unions, insurance, and mortgage broker contacts tailored for B2B outreach.",
    pageType: "CollectionPage",
  },
  "Pharmaceutical-Email-List/index.html": {
    title: "Pharmaceutical Companies Email List | GlobalMarco",
    description:
      "Reach verified pharmaceutical companies, R&D executives, and biotech decision-makers with GlobalMarco's customized pharmaceutical email list.",
    h1Override: "Pharmaceutical Companies Email List",
    pageType: "Service",
  },
  "Pharmaceuticals-Email-List/index.html": {
    title: "Pharmaceuticals Industry Mailing List | GlobalMarco",
    description:
      "Connect with pharmaceuticals manufacturers, suppliers, and compliance leaders using GlobalMarco's opt-in pharmaceuticals industry mailing database.",
    h1Override: "Pharmaceuticals Industry Mailing List",
    pageType: "Service",
  },
  "services/index.html": {
    title: "Software, AI, Web & Mobile App Services | GlobalMarco",
    description:
      "GlobalMarco builds custom software, web and mobile apps, AI agents, RPA automation, and ERP/CRM systems tailored to streamline business operations.",
    pageType: "CollectionPage",
  },
  "services/ai-development-automation/index.html": {
    title: "AI Development & Automation Services | GlobalMarco",
    description:
      "Automate workflows with GlobalMarco AI agents, chatbots, generative AI, custom GPTs, and machine learning solutions engineered for enterprise scale.",
    pageType: "Service",
  },
  "services/custom-software-development/index.html": {
    title: "Custom Software Development Services | GlobalMarco",
    description:
      "Build scalable enterprise applications, SaaS products, desktop tools, and custom CRM or ERP software engineered around your business workflows.",
    pageType: "Service",
  },
  "services/erp-crm-development-services/index.html": {
    title: "ERP & CRM Software Development Services | GlobalMarco",
    description:
      "Unify finance, inventory, HR, and customer pipelines with custom ERP, CRM, and automated system integration services from GlobalMarco.",
    pageType: "Service",
  },
  "services/erp-crm-development-services/hrm-software-development/index.html": {
    title: "HRM Software Development Services | GlobalMarco",
    description:
      "Custom HRM software with employee profiles, attendance, leave tracking, shift scheduling, payroll workflows, and performance reviews by GlobalMarco.",
    pageType: "Service",
  },
  "services/erp-crm-development-services/inventory-management-software-development/index.html": {
    title: "Inventory Management Software Development | GlobalMarco",
    description:
      "Custom inventory management systems with real-time stock tracking, supplier orders, warehouse transfers, barcode scanning, and low-stock alerts.",
    pageType: "Service",
  },
  "services/mobile-app-development/index.html": {
    title: "Mobile App Development Services | GlobalMarco",
    description:
      "Native iOS, Android, Flutter, and React Native mobile app development by GlobalMarco—built for fast performance, security, and business growth.",
    pageType: "Service",
  },
  "services/rpa-business-process-automation/index.html": {
    title: "RPA & Business Process Automation Services | GlobalMarco",
    description:
      "Eliminate repetitive manual tasks across spreadsheets, apps, and databases with GlobalMarco RPA, workflow automation, and document processing.",
    pageType: "Service",
  },
  "services/web-development/index.html": {
    title: "Web Development & Full-Stack Services | GlobalMarco",
    description:
      "Modern responsive websites, full-stack web apps, e-commerce stores, CMS platforms, and PWAs engineered by GlobalMarco for speed and SEO.",
    pageType: "Service",
  },
  "search/index.html": {
    title: "Search Unavailable | Browse GlobalMarco Catalog",
    description:
      "GlobalMarco site search is not available. Browse our B2B email list data cards, industry directories, and software development services instead.",
    robots: "noindex, follow",
  },
  "index-2/index.html": {
    canonical: `${SITE_URL}/`,
    robots: "noindex, follow",
    ogImage: `${SITE_URL}/assets/img/hero-main.webp`,
  },
};

export const BLOG_POST_FIXES = {
  "boost_your_business_with_a_property_managers_email_database/index.html": {
    alt: "Property managers email database strategy overview",
    date: "2023-05-02",
  },
  "Building_and_utilizing_a_high_quality_property_management_email_list/index.html": {
    alt: "Building and utilizing a property management email list",
    date: "2023-05-07",
  },
  "building_a_successful_property_management_email_database/index.html": {
    alt: "Building a successful property management email database",
    date: "2023-05-02",
  },
  "drive-your-business-forward-with-automotive-email-lists-strategies-you-have-not-tried-yet/index.html": {
    alt: "Automotive email lists marketing strategy guide",
    date: "2023-03-07",
  },
  "from_prospects_to_profit_how_an_email_list_can_transform_your_property_management_business/index.html": {
    alt: "Property management email list lead conversion workflow",
    date: "2023-05-05",
  },
  "how-every-hospital-can-improve-their-service-quickly/index.html": {
    alt: "Hospital service quality and healthcare outreach overview",
    date: "2023-02-01",
  },
  "how-to-buy-doctors-email-lists-for-effective-email-marketing/index.html": {
    alt: "Doctors email list guide for healthcare B2B outreach",
    date: "2023-02-12",
  },
  "how-to-choose-the-best-pharmaceutical-email-list/index.html": {
    alt: "Choosing a verified pharmaceutical email list",
    date: "2023-01-10",
  },
  "how-to-use-dentist-email-lists-for-your-business/index.html": {
    alt: "Dentist email lists guide for B2B outreach",
    date: "2023-01-13",
  },
  "how_to_create_a_targeted_and_engaged_property_manager_email_list/index.html": {
    alt: "Creating a targeted property manager email list",
    date: "2023-05-05",
  },
  "revolutionize-your-property-management-business-how-an-email-list-can-help-you-succeed/index.html": {
    alt: "Property management email list growth strategy",
    date: "2023-02-28",
  },
  "the-future-of-offshore-oil-and-gas-exploration-innovations-and-challenges/index.html": {
    alt: "Offshore oil and gas exploration industry overview",
    date: "2023-03-17",
  },
  "the_hidden_benefits_of_a_property_management_mailing_database/index.html": {
    alt: "Hidden benefits of a property management mailing database",
    date: "2023-05-07",
  },
  "the_ultimate_guide_to_building_a_high_quality_property_management_mailing_list/index.html": {
    alt: "Ultimate guide to building a property management mailing list",
    date: "2023-05-07",
  },
  "unlocking-the-power-of-real-estate-email-lists-for-your-business/index.html": {
    alt: "Real estate email lists marketing guide",
    date: "2023-03-02",
  },
};
