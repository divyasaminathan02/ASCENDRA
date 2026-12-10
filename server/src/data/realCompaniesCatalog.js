export const COMPANY_CATEGORIES = [
  'Global Product-Based Technology',
  'Indian Product-Based & Technology',
  'IT Services & Consulting',
  'Banking, Financial Services & Fintech',
  'Data Analytics & Business Intelligence',
  'AI, Machine Learning & Generative AI',
  'Semiconductor, Electronics & Embedded Systems',
  'Automotive, Aerospace & Industrial Technology',
  'E-commerce, Retail & Logistics',
  'Cybersecurity & Networking',
  'Healthcare, Pharmaceutical & Health Technology',
  'Telecommunications & Cloud Infrastructure',
];

const C = {
  GLOBAL: COMPANY_CATEGORIES[0],
  INDIAN: COMPANY_CATEGORIES[1],
  ITSERV: COMPANY_CATEGORIES[2],
  FINTECH: COMPANY_CATEGORIES[3],
  DATA: COMPANY_CATEGORIES[4],
  AI: COMPANY_CATEGORIES[5],
  SEMI: COMPANY_CATEGORIES[6],
  AUTO: COMPANY_CATEGORIES[7],
  ECOM: COMPANY_CATEGORIES[8],
  CYBER: COMPANY_CATEGORIES[9],
  HEALTH: COMPANY_CATEGORIES[10],
  TELECOM: COMPANY_CATEGORIES[11],
};

function makeSlug(name) {
  return String(name)
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

function entry(name, domain, categories, description, options = {}) {
  const website = options.website || `https://www.${domain}`;
  const slug = options.slug || makeSlug(name);
  return {
    slug,
    name,
    aliases: options.aliases || [],
    primaryCategory: categories[0],
    categories,
    industry: options.industry || categories[0],
    domain,
    website,
    careersUrl: options.careersUrl || '',
    headquarters: options.headquarters || '',
    description,
    rolesOffered: options.rolesOffered || [],
    requiredSkills: options.requiredSkills || [],
    isGlobalCatalog: true,
    isSample: false,
    source: 'Official Corporate Directory',
  };
}

export const REAL_WORLD_COMPANIES = [
  // ==================== A. GLOBAL PRODUCT-BASED TECHNOLOGY ====================
  entry('Google', 'google.com', [C.GLOBAL, C.TELECOM], 'Global technology company building Search, Android, YouTube, and Google Cloud.', {
    aliases: ['Google Cloud', 'Alphabet'],
    headquarters: 'Mountain View, USA',
    rolesOffered: ['Software Engineer', 'Site Reliability Engineer', 'Data Scientist', 'Cloud Engineer'],
    requiredSkills: ['DSA', 'System Design', 'Python', 'C++', 'Go', 'Distributed Systems'],
  }),
  entry('Microsoft', 'microsoft.com', [C.GLOBAL, C.AI, C.TELECOM], 'Global software and cloud leader behind Windows, Office 365, Microsoft Azure, and Microsoft AI.', {
    aliases: ['Microsoft Azure', 'Microsoft AI'],
    headquarters: 'Redmond, USA',
    rolesOffered: ['Software Engineer', 'Cloud Solution Engineer', 'Data Scientist', 'Applied Scientist'],
    requiredSkills: ['DSA', 'C#', 'C++', 'TypeScript', 'Azure', 'System Design'],
  }),
  entry('Amazon', 'amazon.com', [C.GLOBAL, C.AI, C.ECOM, C.TELECOM], 'Global e-commerce, digital retail, and cloud computing pioneer through Amazon Web Services (AWS).', {
    aliases: ['AWS', 'Amazon Web Services', 'Amazon AI'],
    headquarters: 'Seattle, USA',
    rolesOffered: ['Software Development Engineer', 'Cloud Support Associate', 'Data Engineer', 'Applied Scientist'],
    requiredSkills: ['DSA', 'Java', 'Python', 'AWS', 'System Design', 'SQL'],
  }),
  entry('Apple', 'apple.com', [C.GLOBAL], 'Consumer hardware, silicon, software ecosystems, and cloud services company.', {
    headquarters: 'Cupertino, USA',
    rolesOffered: ['Software Engineer', 'Silicon Verification Engineer', 'Machine Learning Engineer'],
    requiredSkills: ['C++', 'Swift', 'Computer Architecture', 'DSA', 'Operating Systems'],
  }),
  entry('Meta', 'meta.com', [C.GLOBAL], 'Social technology company building Facebook, Instagram, WhatsApp, and open AI research.', {
    headquarters: 'Menlo Park, USA',
    rolesOffered: ['Software Engineer', 'Production Engineer', 'Research Engineer'],
    requiredSkills: ['DSA', 'C++', 'Python', 'React', 'Distributed Systems'],
  }),
  entry('Netflix', 'netflix.com', [C.GLOBAL], 'Global streaming entertainment service powered by large-scale distributed cloud engineering.', {
    headquarters: 'Los Gatos, USA',
    rolesOffered: ['Software Engineer', 'Data Engineer', 'Platform Engineer'],
    requiredSkills: ['Java', 'Distributed Systems', 'AWS', 'Microservices'],
  }),
  entry('Adobe', 'adobe.com', [C.GLOBAL], 'Creative, document cloud, and digital experience software provider.', {
    headquarters: 'San Jose, USA',
    rolesOffered: ['Member of Technical Staff', 'Software Development Engineer', 'Product Engineer'],
    requiredSkills: ['C++', 'JavaScript', 'React', 'Java', 'DSA'],
  }),
  entry('Salesforce', 'salesforce.com', [C.GLOBAL], 'Enterprise cloud CRM, workflow automation, and data platform leader.', {
    headquarters: 'San Francisco, USA',
    rolesOffered: ['Associate Member of Technical Staff', 'Software Engineer', 'Cloud Engineer'],
    requiredSkills: ['Java', 'JavaScript', 'SQL', 'REST APIs', 'DSA'],
  }),
  entry('Oracle', 'oracle.com', [C.GLOBAL, C.TELECOM], 'Enterprise database, ERP applications, and Oracle Cloud Infrastructure (OCI) provider.', {
    aliases: ['Oracle Cloud', 'OCI'],
    headquarters: 'Austin, USA',
    rolesOffered: ['Applications Developer', 'Server Technology Engineer', 'Cloud Engineer'],
    requiredSkills: ['Java', 'SQL', 'DBMS', 'Operating Systems', 'C++'],
  }),
  entry('IBM', 'ibm.com', [C.GLOBAL, C.AI, C.TELECOM], 'Enterprise hybrid cloud, consulting, quantum computing, and IBM watsonx AI company.', {
    aliases: ['IBM watsonx', 'IBM Cloud'],
    headquarters: 'Armonk, USA',
    rolesOffered: ['Associate Systems Engineer', 'Software Developer', 'AI Engineer', 'Cloud Engineer'],
    requiredSkills: ['Java', 'Python', 'Linux', 'Docker', 'SQL'],
  }),
  entry('Intel', 'intel.com', [C.GLOBAL, C.SEMI], 'Semiconductor designer and manufacturer building processors, GPUs, and embedded silicon.', {
    headquarters: 'Santa Clara, USA',
    rolesOffered: ['Graduate Technical Intern', 'SoC Design Engineer', 'Firmware Engineer'],
    requiredSkills: ['C', 'C++', 'Computer Architecture', 'Verilog', 'Linux'],
  }),
  entry('NVIDIA', 'nvidia.com', [C.GLOBAL, C.AI, C.SEMI], 'Leader in GPUs, accelerated computing, CUDA platforms, and generative AI infrastructure.', {
    headquarters: 'Santa Clara, USA',
    rolesOffered: ['System Software Engineer', 'ASIC Verification Engineer', 'Deep Learning Engineer'],
    requiredSkills: ['C++', 'Python', 'CUDA', 'Computer Architecture', 'Deep Learning'],
  }),
  entry('AMD', 'amd.com', [C.GLOBAL, C.SEMI], 'High-performance and adaptive computing company producing CPUs, GPUs, and FPGAs.', {
    headquarters: 'Santa Clara, USA',
    rolesOffered: ['Silicon Design Engineer', 'System Software Engineer', 'Firmware Engineer'],
    requiredSkills: ['C++', 'C', 'Computer Architecture', 'Embedded Systems'],
  }),
  entry('Qualcomm', 'qualcomm.com', [C.GLOBAL, C.SEMI], 'Wireless technology and mobile SoC innovator behind Snapdragon and 5G connectivity.', {
    headquarters: 'San Diego, USA',
    rolesOffered: ['Associate Engineer', 'Embedded Software Engineer', 'Modem Firmware Engineer'],
    requiredSkills: ['C', 'C++', 'Operating Systems', 'Computer Networks', 'DSA'],
  }),
  entry('Cisco', 'cisco.com', [C.GLOBAL, C.CYBER, C.TELECOM], 'Enterprise networking, switching, routing, cloud observability, and cybersecurity company.', {
    headquarters: 'San Jose, USA',
    rolesOffered: ['Software Engineer', 'Consulting Engineer', 'Network Security Engineer'],
    requiredSkills: ['Computer Networks', 'C', 'Python', 'Linux', 'DSA'],
  }),
  entry('Dell Technologies', 'dell.com', [C.GLOBAL], 'Enterprise infrastructure, servers, storage, and client computing manufacturer.', {
    headquarters: 'Round Rock, USA',
    rolesOffered: ['Software Engineer', 'Infrastructure Engineer', 'Data Analyst'],
    requiredSkills: ['Java', 'Python', 'Linux', 'DBMS', 'REST APIs'],
  }),
  entry('HP', 'hp.com', [C.GLOBAL], 'Personal systems, printing hardware, and hybrid-work software technology company.', {
    headquarters: 'Palo Alto, USA',
    rolesOffered: ['Software Engineer', 'Firmware Developer', 'QA Engineer'],
    requiredSkills: ['C++', 'Python', 'Java', 'Testing'],
  }),
  entry('Hewlett Packard Enterprise', 'hpe.com', [C.GLOBAL], 'Edge-to-cloud infrastructure, HPC servers, and enterprise networking platform.', {
    aliases: ['HPE'],
    headquarters: 'Spring, USA',
    rolesOffered: ['R&D Software Engineer', 'Cloud Systems Engineer'],
    requiredSkills: ['C', 'C++', 'Go', 'Linux', 'Networking'],
  }),
  entry('Samsung', 'samsung.com', [C.GLOBAL], 'Global consumer electronics, mobile devices, and enterprise software research organization.', {
    aliases: ['Samsung R&D', 'SRIB'],
    headquarters: 'Suwon, South Korea',
    rolesOffered: ['Software Engineer', 'R&D Engineer', 'Android Engineer'],
    requiredSkills: ['DSA', 'C++', 'Java', 'Operating Systems'],
  }),
  entry('Sony', 'sony.com', [C.GLOBAL], 'Consumer electronics, imaging sensors, gaming platforms, and digital entertainment corporation.', {
    headquarters: 'Tokyo, Japan',
    rolesOffered: ['Software Engineer', 'Embedded Engineer', 'Computer Vision Engineer'],
    requiredSkills: ['C++', 'Python', 'Linux', 'Machine Learning'],
  }),
  entry('SAP', 'sap.com', [C.GLOBAL], 'Enterprise resource planning, business AI, and cloud data management software leader.', {
    aliases: ['SAP Labs'],
    headquarters: 'Walldorf, Germany',
    rolesOffered: ['Associate Developer', 'Software Engineer', 'Cloud Engineer'],
    requiredSkills: ['Java', 'JavaScript', 'SQL', 'DBMS', 'DSA'],
  }),
  entry('VMware', 'vmware.com', [C.GLOBAL, C.TELECOM], 'Cloud virtualization, software-defined networking, and modern infrastructure software provider.', {
    headquarters: 'Palo Alto, USA',
    rolesOffered: ['Member of Technical Staff', 'Systems Software Engineer'],
    requiredSkills: ['C++', 'Operating Systems', 'Distributed Systems', 'Go'],
  }),
  entry('ServiceNow', 'servicenow.com', [C.GLOBAL, C.AI], 'Cloud platform for enterprise IT service automation and ServiceNow AI workflows.', {
    aliases: ['ServiceNow AI'],
    headquarters: 'Santa Clara, USA',
    rolesOffered: ['Associate Software Engineer', 'Frontend Engineer', 'ML Engineer'],
    requiredSkills: ['Java', 'JavaScript', 'React', 'DSA', 'SQL'],
  }),
  entry('Workday', 'workday.com', [C.GLOBAL], 'Enterprise cloud applications for human capital management and financial planning.', {
    headquarters: 'Pleasanton, USA',
    rolesOffered: ['Associate Software Development Engineer', 'QA Engineer'],
    requiredSkills: ['Java', 'TypeScript', 'SQL', 'REST APIs'],
  }),
  entry('Intuit', 'intuit.com', [C.GLOBAL], 'Financial technology platform behind TurboTax, QuickBooks, and Credit Karma.', {
    headquarters: 'Mountain View, USA',
    rolesOffered: ['Software Engineer 1', 'Data Engineer'],
    requiredSkills: ['Java', 'React', 'Node.js', 'SQL', 'System Design'],
  }),
  entry('PayPal', 'paypal.com', [C.GLOBAL, C.FINTECH], 'Global digital payments platform enabling online merchant and peer-to-peer transactions.', {
    headquarters: 'San Jose, USA',
    rolesOffered: ['Software Engineer', 'Risk Data Analyst', 'Backend Engineer'],
    requiredSkills: ['Java', 'Node.js', 'SQL', 'DSA', 'REST APIs'],
  }),
  entry('eBay', 'ebay.com', [C.GLOBAL], 'Global online marketplace connecting buyers and sellers across international commerce.', {
    headquarters: 'San Jose, USA',
    rolesOffered: ['Software Engineer', 'Backend Developer'],
    requiredSkills: ['Java', 'Go', 'SQL', 'DSA'],
  }),
  entry('Uber', 'uber.com', [C.GLOBAL, C.ECOM], 'Mobility, ride-hailing, and delivery technology platform operating at global real-time scale.', {
    headquarters: 'San Francisco, USA',
    rolesOffered: ['Software Engineer 1', 'Data Scientist', 'Mobile Engineer'],
    requiredSkills: ['DSA', 'Go', 'Java', 'Distributed Systems', 'SQL'],
  }),
  entry('Airbnb', 'airbnb.com', [C.GLOBAL], 'Global online marketplace for homestays, travel lodging, and experiences.', {
    headquarters: 'San Francisco, USA',
    rolesOffered: ['Software Engineer', 'Data Engineer'],
    requiredSkills: ['Java', 'Ruby', 'React', 'SQL', 'System Design'],
  }),
  entry('LinkedIn', 'linkedin.com', [C.GLOBAL], 'Professional networking platform, talent marketplace, and B2B graph infrastructure.', {
    headquarters: 'Sunnyvale, USA',
    rolesOffered: ['Software Engineer', 'Site Reliability Engineer'],
    requiredSkills: ['Java', 'Python', 'Distributed Systems', 'DSA'],
  }),
  entry('Spotify', 'spotify.com', [C.GLOBAL], 'Digital audio streaming and personalized recommendation platform.', {
    headquarters: 'Stockholm, Sweden',
    rolesOffered: ['Backend Engineer', 'Data Engineer', 'ML Engineer'],
    requiredSkills: ['Java', 'Python', 'Distributed Systems', 'SQL'],
  }),
  entry('Atlassian', 'atlassian.com', [C.GLOBAL], 'Collaboration and developer workflow software company building Jira, Confluence, and Bitbucket.', {
    headquarters: 'Sydney, Australia',
    rolesOffered: ['Software Developer', 'Site Reliability Engineer'],
    requiredSkills: ['Java', 'React', 'TypeScript', 'DSA', 'System Design'],
  }),
  entry('GitHub', 'github.com', [C.GLOBAL], 'Developer platform for Git version control, CI/CD, and AI-assisted software engineering.', {
    headquarters: 'San Francisco, USA',
    rolesOffered: ['Software Engineer', 'Platform Engineer'],
    requiredSkills: ['Go', 'TypeScript', 'React', 'Distributed Systems'],
  }),
  entry('GitLab', 'gitlab.com', [C.GLOBAL], 'End-to-end DevSecOps platform delivered as an all-remote software organization.', {
    headquarters: 'San Francisco, USA',
    rolesOffered: ['Backend Engineer', 'Frontend Engineer'],
    requiredSkills: ['Go', 'Ruby', 'Vue', 'PostgreSQL'],
  }),
  entry('Dropbox', 'dropbox.com', [C.GLOBAL], 'Cloud file hosting, team collaboration, and intelligent workspace platform.', {
    headquarters: 'San Francisco, USA',
    rolesOffered: ['Software Engineer', 'Systems Engineer'],
    requiredSkills: ['Python', 'Rust', 'Go', 'Distributed Systems'],
  }),
  entry('Cloudflare', 'cloudflare.com', [C.GLOBAL, C.CYBER, C.TELECOM], 'Global connectivity cloud offering CDN, DNS, Workers edge compute, and DDoS security.', {
    headquarters: 'San Francisco, USA',
    rolesOffered: ['Systems Engineer', 'Network Engineer', 'Security Engineer'],
    requiredSkills: ['Go', 'Rust', 'C', 'Computer Networks', 'Linux'],
  }),
  entry('Stripe', 'stripe.com', [C.GLOBAL, C.FINTECH], 'Programmable financial infrastructure and payments APIs for internet businesses.', {
    headquarters: 'South San Francisco / Dublin',
    rolesOffered: ['Software Engineer', 'New Grad Backend Engineer'],
    requiredSkills: ['Java', 'Ruby', 'Go', 'Distributed Systems', 'REST APIs'],
  }),
  entry('Reddit', 'reddit.com', [C.GLOBAL], 'Community-driven social network and discussion platform.', {
    headquarters: 'San Francisco, USA',
    rolesOffered: ['Software Engineer', 'ML Engineer'],
    requiredSkills: ['Python', 'Go', 'React', 'Distributed Systems'],
  }),
  entry('Pinterest', 'pinterest.com', [C.GLOBAL], 'Visual discovery engine for recipes, style, and design inspiration.', {
    headquarters: 'San Francisco, USA',
    rolesOffered: ['Software Engineer', 'ML Engineer'],
    requiredSkills: ['Python', 'Java', 'C++', 'Machine Learning'],
  }),
  entry('Snap', 'snap.com', [C.GLOBAL], 'Camera and messaging company building Snapchat and augmented reality platforms.', {
    headquarters: 'Santa Monica, USA',
    rolesOffered: ['Software Engineer', 'Computer Vision Engineer'],
    requiredSkills: ['C++', 'Java', 'Python', 'DSA'],
  }),
  entry('X', 'x.com', [C.GLOBAL], 'Real-time global microblogging and public conversation platform.', {
    headquarters: 'Bastrop, USA',
    rolesOffered: ['Software Engineer', 'Systems Engineer'],
    requiredSkills: ['Java', 'Scala', 'C++', 'Distributed Systems'],
  }),
  entry('Tesla', 'tesla.com', [C.GLOBAL], 'Electric vehicles, battery storage, solar energy, and autonomous driving technology.', {
    headquarters: 'Austin, USA',
    rolesOffered: ['Software Engineer', 'Embedded Systems Engineer', 'Controls Engineer'],
    requiredSkills: ['C++', 'Python', 'Embedded Systems', 'Linux'],
  }),
  entry('Walmart', 'walmart.com', [C.GLOBAL, C.ECOM], 'Omnichannel retail leader powered globally by Walmart Global Tech engineering centers.', {
    aliases: ['Walmart Global Tech', 'Walmart Labs'],
    headquarters: 'Bentonville, USA',
    rolesOffered: ['Software Engineer II', 'Data Engineer', 'Platform Engineer'],
    requiredSkills: ['Java', 'React', 'DSA', 'Distributed Systems', 'SQL'],
  }),
  entry('Bloomberg', 'bloomberg.com', [C.GLOBAL], 'Global financial data, news, analytics terminal, and trading technology provider.', {
    headquarters: 'New York, USA',
    rolesOffered: ['Software Engineer', 'Financial Software Developer'],
    requiredSkills: ['C++', 'Python', 'JavaScript', 'DSA', 'Networking'],
  }),
  entry('Morgan Stanley', 'morganstanley.com', [C.GLOBAL, C.FINTECH], 'Global investment bank and wealth management firm hiring through Morgan Stanley Technology.', {
    aliases: ['Morgan Stanley Technology'],
    headquarters: 'New York, USA',
    rolesOffered: ['Technology Analyst', 'Software Developer'],
    requiredSkills: ['Java', 'C++', 'SQL', 'DSA', 'OOP'],
  }),
  entry('Goldman Sachs', 'goldmansachs.com', [C.GLOBAL, C.FINTECH], 'Global investment banking and securities firm powered by Goldman Sachs Engineering.', {
    aliases: ['Goldman Sachs Engineering'],
    headquarters: 'New York, USA',
    rolesOffered: ['Engineering Analyst', 'Software Engineer', 'Quantitative Analyst'],
    requiredSkills: ['DSA', 'Java', 'Python', 'SQL', 'Probability'],
  }),
  entry('JPMorgan Chase', 'jpmorganchase.com', [C.GLOBAL, C.FINTECH], 'Global banking and financial services firm operating JPMorgan Chase Technology hubs.', {
    aliases: ['JPMorgan Chase Technology', 'JPMC'],
    headquarters: 'New York, USA',
    rolesOffered: ['Software Engineer Program', 'Data Analyst', 'Cloud Engineer'],
    requiredSkills: ['Java', 'React', 'Python', 'SQL', 'REST APIs'],
  }),

  // ==================== B. INDIAN PRODUCT-BASED & TECHNOLOGY ====================
  entry('Zoho', 'zoho.com', [C.INDIAN, C.AI], 'Indian enterprise SaaS leader offering CRM, workplace apps, and Zoho AI business software.', {
    aliases: ['Zoho AI'],
    headquarters: 'Chennai, India',
    rolesOffered: ['Member Technical Staff', 'Software Developer', 'QA Engineer'],
    requiredSkills: ['C', 'C++', 'Java', 'DSA', 'DBMS'],
  }),
  entry('Freshworks', 'freshworks.com', [C.INDIAN, C.AI], 'SaaS customer engagement and IT service platform powering global support teams.', {
    aliases: ['Freshworks AI'],
    headquarters: 'Chennai / San Mateo',
    rolesOffered: ['Software Engineer', 'Frontend Engineer', 'Support Engineer'],
    requiredSkills: ['JavaScript', 'React', 'Ruby', 'Java', 'REST APIs'],
  }),
  entry('Razorpay', 'razorpay.com', [C.INDIAN, C.FINTECH], 'Full-stack Indian payments, payroll, and banking fintech platform.', {
    headquarters: 'Bengaluru, India',
    rolesOffered: ['Software Development Engineer', 'Product Analyst'],
    requiredSkills: ['Go', 'PHP', 'Node.js', 'SQL', 'Distributed Systems'],
  }),
  entry('PhonePe', 'phonepe.com', [C.INDIAN, C.FINTECH], 'Indian digital payments and financial services platform built on UPI scale.', {
    headquarters: 'Bengaluru, India',
    rolesOffered: ['Software Engineer', 'Data Analyst'],
    requiredSkills: ['Java', 'DSA', 'DBMS', 'Distributed Systems'],
  }),
  entry('Paytm', 'paytm.com', [C.INDIAN, C.FINTECH], 'Indian consumer payments, commerce, and merchant financial services company.', {
    headquarters: 'Noida, India',
    rolesOffered: ['Software Engineer', 'Backend Developer'],
    requiredSkills: ['Java', 'Node.js', 'SQL', 'DSA'],
  }),
  entry('CRED', 'cred.club', [C.INDIAN, C.FINTECH], 'Members-only Indian fintech platform for credit card payments and financial products.', {
    headquarters: 'Bengaluru, India',
    rolesOffered: ['Backend Engineer', 'Frontend Engineer', 'Android Engineer'],
    requiredSkills: ['Go', 'Java', 'React', 'Distributed Systems'],
  }),
  entry('Groww', 'groww.in', [C.INDIAN, C.FINTECH], 'Indian retail investing and wealth-tech platform for stocks, mutual funds, and ETFs.', {
    headquarters: 'Bengaluru, India',
    rolesOffered: ['Software Development Engineer', 'QA Engineer'],
    requiredSkills: ['Java', 'React', 'Spring Boot', 'SQL'],
  }),
  entry('Zerodha', 'zerodha.com', [C.INDIAN, C.FINTECH], 'Indian retail brokerage and financial technology company running Kite and Coin.', {
    headquarters: 'Bengaluru, India',
    rolesOffered: ['Software Engineer', 'Systems Engineer'],
    requiredSkills: ['Go', 'Python', 'Vue', 'PostgreSQL', 'Linux'],
  }),
  entry('Flipkart', 'flipkart.com', [C.INDIAN, C.ECOM], 'Major Indian e-commerce marketplace and supply-chain technology platform.', {
    headquarters: 'Bengaluru, India',
    rolesOffered: ['SDE 1', 'Data Scientist', 'Business Analyst'],
    requiredSkills: ['DSA', 'Java', 'System Design', 'SQL'],
  }),
  entry('Myntra', 'myntra.com', [C.INDIAN, C.ECOM], 'Indian fashion and lifestyle e-commerce technology company.', {
    headquarters: 'Bengaluru, India',
    rolesOffered: ['Software Engineer', 'Frontend Developer'],
    requiredSkills: ['Java', 'React', 'DSA', 'SQL'],
  }),
  entry('Swiggy', 'swiggy.com', [C.INDIAN, C.ECOM], 'On-demand food delivery, quick-commerce, and hyperlocal logistics platform.', {
    headquarters: 'Bengaluru, India',
    rolesOffered: ['SDE 1', 'Data Analyst', 'Backend Engineer'],
    requiredSkills: ['Go', 'Java', 'DSA', 'SQL'],
  }),
  entry('Zomato', 'zomato.com', [C.INDIAN, C.ECOM], 'Food delivery, restaurant discovery, and quick-commerce technology platform.', {
    headquarters: 'Gurugram, India',
    rolesOffered: ['Software Development Engineer', 'Product Analyst'],
    requiredSkills: ['Go', 'Python', 'React', 'SQL', 'DSA'],
  }),
  entry('Meesho', 'meesho.com', [C.INDIAN, C.ECOM], 'Social and value-focused Indian e-commerce marketplace.', {
    headquarters: 'Bengaluru, India',
    rolesOffered: ['SDE 1', 'Data Analyst'],
    requiredSkills: ['Java', 'Go', 'DSA', 'SQL'],
  }),
  entry('ShareChat', 'sharechat.com', [C.INDIAN], 'Indian regional social media and short-video technology company.', {
    headquarters: 'Bengaluru, India',
    rolesOffered: ['SDE 1', 'ML Engineer'],
    requiredSkills: ['Go', 'Python', 'Distributed Systems', 'DSA'],
  }),
  entry('InMobi', 'inmobi.com', [C.INDIAN], 'Mobile marketing cloud, advertising technology, and Glance lock-screen platform.', {
    headquarters: 'Bengaluru, India',
    rolesOffered: ['Software Engineer', 'Data Engineer'],
    requiredSkills: ['Java', 'Scala', 'Distributed Systems', 'DSA'],
  }),
  entry('BrowserStack', 'browserstack.com', [C.INDIAN], 'Cloud web and mobile testing platform used by global software teams.', {
    headquarters: 'Mumbai, India',
    rolesOffered: ['Software Engineer', 'QA Automation Engineer'],
    requiredSkills: ['JavaScript', 'Node.js', 'Ruby', 'Linux'],
  }),
  entry('Postman', 'postman.com', [C.INDIAN], 'API collaboration platform built for designing, testing, and documenting APIs.', {
    headquarters: 'Bengaluru / San Francisco',
    rolesOffered: ['Software Engineer', 'API Platform Engineer'],
    requiredSkills: ['JavaScript', 'Node.js', 'React', 'REST APIs'],
  }),
  entry('Druva', 'druva.com', [C.INDIAN], 'Cloud data protection, backup, and SaaS security company.', {
    headquarters: 'Pune / Sunnyvale',
    rolesOffered: ['Software Engineer', 'Cloud Storage Engineer'],
    requiredSkills: ['Go', 'Python', 'AWS', 'Linux'],
  }),
  entry('Chargebee', 'chargebee.com', [C.INDIAN], 'Subscription billing and revenue operations SaaS platform.', {
    headquarters: 'Chennai / San Francisco',
    rolesOffered: ['Software Engineer', 'Product Engineer'],
    requiredSkills: ['Java', 'React', 'SQL', 'REST APIs'],
  }),
  entry('Juspay', 'juspay.in', [C.INDIAN], 'High-scale payment orchestration and UPI infrastructure technology company.', {
    headquarters: 'Bengaluru, India',
    rolesOffered: ['Software Engineer', 'Functional Programmer'],
    requiredSkills: ['DSA', 'Haskell', 'PureScript', 'Rust', 'Networking'],
  }),
  entry('Whatfix', 'whatfix.com', [C.INDIAN], 'Enterprise digital adoption platform guiding software onboarding and workflows.', {
    headquarters: 'Bengaluru, India',
    rolesOffered: ['Software Engineer', 'Frontend Engineer'],
    requiredSkills: ['JavaScript', 'React', 'Java', 'REST APIs'],
  }),
  entry('Hasura', 'hasura.io', [C.INDIAN], 'Developer data-access and GraphQL API engine over databases and services.', {
    headquarters: 'Bengaluru / San Francisco',
    rolesOffered: ['Software Engineer', 'Solutions Engineer'],
    requiredSkills: ['Haskell', 'Go', 'TypeScript', 'PostgreSQL'],
  }),
  entry('Darwinbox', 'darwinbox.com', [C.INDIAN], 'Cloud human resource management and enterprise workforce platform.', {
    headquarters: 'Hyderabad, India',
    rolesOffered: ['Software Engineer', 'Implementation Consultant'],
    requiredSkills: ['PHP', 'Node.js', 'Angular', 'MySQL'],
  }),
  entry('MoEngage', 'moengage.com', [C.INDIAN], 'Insights-led customer engagement and marketing automation SaaS platform.', {
    headquarters: 'Bengaluru, India',
    rolesOffered: ['Software Engineer', 'Data Engineer'],
    requiredSkills: ['Python', 'React', 'Kafka', 'SQL'],
  }),
  entry('LeadSquared', 'leadsquared.com', [C.INDIAN], 'Sales execution, CRM, and marketing automation SaaS platform.', {
    headquarters: 'Bengaluru, India',
    rolesOffered: ['Associate Software Engineer', 'QA Engineer'],
    requiredSkills: ['C#', 'JavaScript', 'SQL', 'REST APIs'],
  }),
  entry('Delhivery', 'delhivery.com', [C.INDIAN, C.ECOM], 'Integrated Indian supply chain, express parcel, and freight logistics company.', {
    headquarters: 'Gurugram, India',
    rolesOffered: ['Software Development Engineer', 'Data Analyst'],
    requiredSkills: ['Python', 'Go', 'SQL', 'DSA'],
  }),
  entry('Ola', 'olacabs.com', [C.INDIAN, C.ECOM], 'Indian mobility and ride-hailing technology platform.', {
    headquarters: 'Bengaluru, India',
    rolesOffered: ['SDE 1', 'Backend Engineer'],
    requiredSkills: ['Java', 'Go', 'DSA', 'SQL'],
  }),
  entry('OLA Electric', 'olaelectric.com', [C.INDIAN], 'Electric two-wheeler manufacturer developing battery, motor, and vehicle software.', {
    headquarters: 'Bengaluru, India',
    rolesOffered: ['Embedded Software Engineer', 'SDE 1', 'Battery Systems Engineer'],
    requiredSkills: ['C', 'C++', 'Python', 'Embedded Systems'],
  }),
  entry('Ather Energy', 'atherenergy.com', [C.INDIAN], 'Electric scooter manufacturer building connected dashboards, BMS, and charging networks.', {
    headquarters: 'Bengaluru, India',
    rolesOffered: ['Embedded Firmware Engineer', 'Software Engineer'],
    requiredSkills: ['C', 'C++', 'Python', 'Linux'],
  }),
  entry('Urban Company', 'urbancompany.com', [C.INDIAN], 'App-based home services marketplace across India and international cities.', {
    headquarters: 'Gurugram, India',
    rolesOffered: ['SDE 1', 'Data Analyst'],
    requiredSkills: ['Node.js', 'React', 'DSA', 'SQL'],
  }),
  entry('Practo', 'practo.com', [C.INDIAN, C.HEALTH], 'Digital healthcare platform connecting patients with doctors, clinics, and diagnostics.', {
    headquarters: 'Bengaluru, India',
    rolesOffered: ['Software Engineer', 'Backend Developer'],
    requiredSkills: ['Python', 'JavaScript', 'SQL', 'REST APIs'],
  }),
  entry('NoBroker', 'nobroker.in', [C.INDIAN], 'Brokerage-free Indian real estate and home services marketplace.', {
    headquarters: 'Bengaluru, India',
    rolesOffered: ['Software Engineer', 'Data Scientist'],
    requiredSkills: ['Java', 'React', 'SQL', 'DSA'],
  }),
  entry('Uniphore', 'uniphore.com', [C.INDIAN], 'Enterprise conversational AI and contact-center automation software company.', {
    headquarters: 'Chennai / Palo Alto',
    rolesOffered: ['Software Engineer', 'NLP Engineer'],
    requiredSkills: ['Python', 'NLP', 'Java', 'Machine Learning'],
  }),
  entry('Tally Solutions', 'tallysolutions.com', [C.INDIAN], 'Business accounting, GST compliance, and ERP software company.', {
    headquarters: 'Bengaluru, India',
    rolesOffered: ['Software Engineer', 'Quality Engineer'],
    requiredSkills: ['C++', 'DBMS', 'OOP', 'DSA'],
  }),
  entry('Policybazaar', 'policybazaar.com', [C.INDIAN, C.FINTECH], 'Online insurance comparison and consumer fintech marketplace in India.', {
    headquarters: 'Gurugram, India',
    rolesOffered: ['Software Engineer', 'Data Analyst'],
    requiredSkills: ['.NET', 'React', 'SQL', 'JavaScript'],
  }),
  entry('Nykaa', 'nykaa.com', [C.INDIAN, C.ECOM], 'Omnichannel Indian beauty, wellness, and fashion commerce platform.', {
    headquarters: 'Mumbai, India',
    rolesOffered: ['SDE 1', 'Frontend Engineer'],
    requiredSkills: ['Java', 'React', 'Node.js', 'SQL'],
  }),
  entry('Dream11', 'dream11.com', [C.INDIAN], 'Indian fantasy sports platform built for high-concurrency live match traffic.', {
    headquarters: 'Mumbai, India',
    rolesOffered: ['SDE 1', 'Site Reliability Engineer'],
    requiredSkills: ['Java', 'Go', 'React Native', 'Distributed Systems'],
  }),
  entry('Games24x7', 'games24x7.com', [C.INDIAN], 'Indian online skill-gaming and data science technology company.', {
    headquarters: 'Mumbai, India',
    rolesOffered: ['Software Engineer', 'Data Scientist'],
    requiredSkills: ['Java', 'Python', 'SQL', 'Machine Learning'],
  }),
  entry('Tata Digital', 'tatadigital.com', [C.INDIAN], 'Digital consumer commerce and Tata Neu loyalty platform of the Tata Group.', {
    headquarters: 'Mumbai, India',
    rolesOffered: ['Software Engineer', 'Product Analyst'],
    requiredSkills: ['Java', 'React', 'Node.js', 'SQL'],
  }),
  entry('Jio', 'jio.com', [C.INDIAN, C.TELECOM], 'India telecom, 5G network, broadband, and Jio Platforms digital ecosystem.', {
    aliases: ['Jio Platforms', 'Reliance Jio'],
    headquarters: 'Navi Mumbai, India',
    rolesOffered: ['Graduate Engineer Trainee', 'Software Developer', 'Network Engineer'],
    requiredSkills: ['Java', 'Python', 'React', 'Computer Networks'],
  }),
  entry('Reliance Retail', 'relianceretail.com', [C.INDIAN, C.ECOM], 'Retail and digital commerce group powered by Reliance Retail Technology.', {
    aliases: ['Reliance Retail Technology'],
    headquarters: 'Mumbai, India',
    rolesOffered: ['Software Engineer', 'Data Analyst'],
    requiredSkills: ['Java', 'SQL', 'Python', 'React'],
  }),

  // ==================== C. IT SERVICES & CONSULTING ====================
  entry('Tata Consultancy Services (TCS)', 'tcs.com', [C.ITSERV], 'Global IT services, consulting, and enterprise digital transformation company.', {
    aliases: ['TCS', 'Tata Consultancy Services'],
    headquarters: 'Mumbai, India',
    rolesOffered: ['System Engineer', 'Digital Cadre Developer', 'Prime Cadre Engineer'],
    requiredSkills: ['Java', 'Python', 'SQL', 'DSA', 'OOP'],
  }),
  entry('Infosys', 'infosys.com', [C.ITSERV], 'Global digital services and consulting corporation operating Infosys Springboard & Topaz.', {
    headquarters: 'Bengaluru, India',
    rolesOffered: ['Systems Engineer', 'Specialist Programmer', 'Digital Specialist Engineer'],
    requiredSkills: ['Java', 'Python', 'DBMS', 'DSA'],
  }),
  entry('Wipro', 'wipro.com', [C.ITSERV], 'Global technology services, cloud transformation, and engineering consulting company.', {
    headquarters: 'Bengaluru, India',
    rolesOffered: ['Project Engineer', 'Turbo Hiring Engineer'],
    requiredSkills: ['Java', 'Python', 'SQL', 'OOP'],
  }),
  entry('HCLTech', 'hcltech.com', [C.ITSERV], 'Global IT services, digital engineering, and infrastructure management provider.', {
    aliases: ['HCL Technologies'],
    headquarters: 'Noida, India',
    rolesOffered: ['Graduate Engineer Trainee', 'Software Engineer'],
    requiredSkills: ['Java', 'C', 'SQL', 'Linux'],
  }),
  entry('Tech Mahindra', 'techmahindra.com', [C.ITSERV], 'IT consulting, telecom engineering, and enterprise digital services firm.', {
    headquarters: 'Pune, India',
    rolesOffered: ['Associate Software Engineer', 'Telecom Engineer'],
    requiredSkills: ['Java', 'Python', 'SQL', 'Networking'],
  }),
  entry('LTIMindtree', 'ltimindtree.com', [C.ITSERV], 'Global technology consulting and digital solutions company under the L&T Group.', {
    headquarters: 'Mumbai, India',
    rolesOffered: ['Graduate Engineer Trainee', 'Software Engineer'],
    requiredSkills: ['Java', 'C++', 'SQL', 'OOP'],
  }),
  entry('Mphasis', 'mphasis.com', [C.ITSERV], 'Cloud and cognitive IT services provider serving banking and enterprise clients.', {
    headquarters: 'Bengaluru, India',
    rolesOffered: ['Associate Software Engineer', 'Application Developer'],
    requiredSkills: ['Java', 'Python', 'SQL'],
  }),
  entry('Persistent Systems', 'persistent.com', [C.ITSERV], 'Digital engineering and enterprise modernization software services company.', {
    headquarters: 'Pune, India',
    rolesOffered: ['Software Engineer', 'Full-Stack Developer'],
    requiredSkills: ['Java', 'Python', 'React', 'DSA', 'SQL'],
  }),
  entry('Coforge', 'coforge.com', [C.ITSERV], 'Global digital services and IT solutions firm across travel, BFS, and insurance.', {
    headquarters: 'Noida, India',
    rolesOffered: ['Graduate Engineer Trainee', 'Java Developer'],
    requiredSkills: ['Java', 'SQL', 'JavaScript'],
  }),
  entry('Hexaware Technologies', 'hexaware.com', [C.ITSERV], 'IT consulting, cloud automation, and enterprise testing services company.', {
    headquarters: 'Navi Mumbai, India',
    rolesOffered: ['Graduate Engineer Trainee', 'Premier Graduate Engineer'],
    requiredSkills: ['Java', 'Python', 'SQL', 'OOP'],
  }),
  entry('Birlasoft', 'birlasoft.com', [C.ITSERV], 'Enterprise digital, ERP, and IT consulting firm part of the CK Birla Group.', {
    headquarters: 'Pune, India',
    rolesOffered: ['Trainee Software Engineer'],
    requiredSkills: ['Java', 'SQL', 'OOP'],
  }),
  entry('KPIT Technologies', 'kpit.com', [C.ITSERV], 'Automotive embedded software and mobility engineering partner.', {
    headquarters: 'Pune, India',
    rolesOffered: ['Trainee Software Engineer', 'Embedded Developer'],
    requiredSkills: ['C', 'C++', 'Embedded Systems', 'AUTOSAR'],
  }),
  entry('Sonata Software', 'sonata-software.com', [C.ITSERV], 'Modernization engineering and cloud data IT services firm.', {
    headquarters: 'Bengaluru, India',
    rolesOffered: ['Digital Engineer Trainee'],
    requiredSkills: ['Java', 'C#', 'SQL', 'React'],
  }),
  entry('Cyient', 'cyient.com', [C.ITSERV, C.AUTO], 'Engineering, manufacturing, aerospace, and digital network solutions firm.', {
    headquarters: 'Hyderabad, India',
    rolesOffered: ['Graduate Engineer Trainee', 'CAD/Embedded Engineer'],
    requiredSkills: ['C', 'C++', 'Python', 'CAD'],
  }),
  entry('Zensar Technologies', 'zensar.com', [C.ITSERV], 'Experience engineering and enterprise technology consulting firm.', {
    headquarters: 'Pune, India',
    rolesOffered: ['Junior Software Engineer'],
    requiredSkills: ['Java', 'Python', 'SQL'],
  }),
  entry('NTT DATA', 'nttdata.com', [C.ITSERV], 'Global IT services, cloud infrastructure, and consulting company.', {
    headquarters: 'Tokyo, Japan',
    rolesOffered: ['Software Development Senior Associate', 'Cloud Analyst'],
    requiredSkills: ['Java', 'SQL', 'Linux', 'Networking'],
  }),
  entry('Capgemini', 'capgemini.com', [C.ITSERV], 'Global consulting, technology services, and digital transformation partner.', {
    headquarters: 'Paris, France',
    rolesOffered: ['Analyst', 'Senior Analyst'],
    requiredSkills: ['Java', 'Python', 'SQL', 'OOP'],
  }),
  entry('Accenture', 'accenture.com', [C.ITSERV, C.AI], 'Global professional services company spanning strategy, consulting, technology, and Accenture AI.', {
    aliases: ['Accenture AI'],
    headquarters: 'Dublin, Ireland',
    rolesOffered: ['Associate Software Engineer', 'Advanced Associate Software Engineer', 'Data Analyst'],
    requiredSkills: ['Java', 'Python', 'SQL', 'Cloud', 'Communication'],
  }),
  entry('Cognizant', 'cognizant.com', [C.ITSERV], 'Multinational IT consulting and software engineering company.', {
    headquarters: 'Teaneck, USA',
    rolesOffered: ['Programmer Analyst Trainee', 'GenC Developer', 'GenC Next Engineer'],
    requiredSkills: ['Java', 'SQL', 'Python', 'OOP'],
  }),
  entry('Deloitte', 'deloitte.com', [C.ITSERV], 'Global consulting, audit, risk advisory, and enterprise technology firm.', {
    aliases: ['Deloitte USI', 'Deloitte India'],
    headquarters: 'London, UK',
    rolesOffered: ['Analyst', 'Technology Consultant', 'Cyber Analyst'],
    requiredSkills: ['Python', 'SQL', 'Cloud', 'Communication'],
  }),
  entry('EY', 'ey.com', [C.ITSERV], 'Global assurance, tax, strategy, and technology consulting firm (Ernst & Young).', {
    aliases: ['Ernst & Young', 'EY GDS'],
    headquarters: 'London, UK',
    rolesOffered: ['Technology Consultant', 'Data Analyst'],
    requiredSkills: ['Python', 'SQL', 'Power BI', 'Communication'],
  }),
  entry('KPMG', 'kpmg.com', [C.ITSERV], 'Global advisory, audit, and enterprise risk technology consulting firm.', {
    headquarters: 'Amstelveen, Netherlands',
    rolesOffered: ['Analyst', 'Data & Risk Consultant'],
    requiredSkills: ['SQL', 'Python', 'Excel', 'Communication'],
  }),
  entry('PwC', 'pwc.com', [C.ITSERV], 'Global professional services network providing advisory, cloud, and cybersecurity consulting.', {
    aliases: ['PricewaterhouseCoopers'],
    headquarters: 'London, UK',
    rolesOffered: ['Technology Associate', 'Cybersecurity Associate'],
    requiredSkills: ['SQL', 'Python', 'Cloud', 'Communication'],
  }),
  entry('DXC Technology', 'dxc.com', [C.ITSERV], 'Enterprise IT infrastructure and mission-critical systems modernization company.', {
    headquarters: 'Ashburn, USA',
    rolesOffered: ['Associate Professional Software Engineer'],
    requiredSkills: ['Java', 'SQL', 'Linux'],
  }),
  entry('CGI', 'cgi.com', [C.ITSERV], 'Global IT and business consulting firm serving enterprise and public sectors.', {
    headquarters: 'Montreal, Canada',
    rolesOffered: ['Software Engineer Trainee'],
    requiredSkills: ['Java', 'SQL', 'REST APIs'],
  }),
  entry('Genpact', 'genpact.com', [C.ITSERV, C.DATA], 'Global professional services firm applying data, analytics, and AI operations.', {
    aliases: ['Genpact Analytics'],
    headquarters: 'New York, USA',
    rolesOffered: ['Business Analyst', 'Data Engineer'],
    requiredSkills: ['SQL', 'Python', 'Statistics', 'Power BI'],
  }),
  entry('EXL', 'exlservice.com', [C.ITSERV, C.DATA], 'Data analytics, digital operations, and insurance/healthcare consulting company.', {
    aliases: ['EXL Analytics', 'EXL Service'],
    headquarters: 'New York, USA',
    rolesOffered: ['Business Analyst', 'Analytics Consultant'],
    requiredSkills: ['SQL', 'Python', 'Statistics', 'Tableau'],
  }),
  entry('Virtusa', 'virtusa.com', [C.ITSERV], 'Digital engineering and IT consulting company serving financial and telecom clients.', {
    headquarters: 'Southborough, USA',
    rolesOffered: ['Associate Engineer', 'Full-Stack Developer'],
    requiredSkills: ['Java', 'React', 'SQL'],
  }),
  entry('Sopra Steria', 'soprasteria.com', [C.ITSERV], 'European consulting, digital services, and software development company.', {
    headquarters: 'Paris, France',
    rolesOffered: ['Engineer Trainee'],
    requiredSkills: ['Java', 'Angular', 'SQL'],
  }),
  entry('Atos', 'atos.net', [C.ITSERV], 'Global digital transformation, cloud, and high-performance computing services provider.', {
    headquarters: 'Bezons, France',
    rolesOffered: ['Associate Consultant'],
    requiredSkills: ['Java', 'Linux', 'Networking'],
  }),
  entry('L&T Technology Services', 'ltts.com', [C.ITSERV, C.SEMI, C.AUTO], 'Pure-play engineering R&D services company in embedded, industrial, and cloud engineering.', {
    aliases: ['LTTS'],
    headquarters: 'Vadodara, India',
    rolesOffered: ['Graduate Engineer Trainee', 'Embedded Engineer'],
    requiredSkills: ['C', 'C++', 'Embedded Systems', 'Python'],
  }),
  entry('Tata Technologies', 'tatatechnologies.com', [C.ITSERV, C.AUTO], 'Global product engineering and digital manufacturing services firm.', {
    headquarters: 'Pune, India',
    rolesOffered: ['Graduate Engineer Trainee', 'Software Developer'],
    requiredSkills: ['C++', 'Python', 'PLM', 'Java'],
  }),
  entry('UST', 'ust.com', [C.ITSERV], 'Digital transformation and IT engineering solutions company.', {
    headquarters: 'Aliso Viejo, USA',
    rolesOffered: ['Software Developer Trainee'],
    requiredSkills: ['Java', 'Python', 'SQL'],
  }),
  entry('Publicis Sapient', 'publicissapient.com', [C.ITSERV], 'Digital business transformation and cloud product engineering consultancy.', {
    headquarters: 'Boston, USA',
    rolesOffered: ['Associate Software Development Engineer', 'Data Engineer'],
    requiredSkills: ['Java', 'React', 'DSA', 'Cloud'],
  }),
  entry('Nagarro', 'nagarro.com', [C.ITSERV], 'Global digital engineering leader specializing in agile software product delivery.', {
    headquarters: 'Munich, Germany',
    rolesOffered: ['Associate Software Engineer', 'Full-Stack Developer'],
    requiredSkills: ['Java', 'React', 'DSA', 'SQL'],
  }),
  entry('Globant', 'globant.com', [C.ITSERV], 'Digitally native engineering and cognitive technology consulting company.', {
    headquarters: 'Luxembourg / Buenos Aires',
    rolesOffered: ['Software Engineer', 'Frontend Developer'],
    requiredSkills: ['JavaScript', 'React', 'Java', 'Node.js'],
  }),
  entry('EPAM Systems', 'epam.com', [C.ITSERV], 'Software platform engineering and digital product consulting firm.', {
    headquarters: 'Newtown, USA',
    rolesOffered: ['Junior Software Engineer'],
    requiredSkills: ['Java', 'JavaScript', 'DSA', 'OOP'],
  }),
  entry('Thoughtworks', 'thoughtworks.com', [C.ITSERV], 'Global technology consultancy focused on software excellence, agile delivery, and data platforms.', {
    headquarters: 'Chicago, USA',
    rolesOffered: ['Graduate Application Developer'],
    requiredSkills: ['OOP', 'Java', 'TypeScript', 'Testing', 'Clean Code'],
  }),

  // ==================== D. BANKING, FINANCIAL SERVICES & FINTECH ====================
  entry('Barclays', 'barclays.com', [C.FINTECH], 'British universal bank with major engineering centers powering global banking technology.', {
    headquarters: 'London, UK',
    rolesOffered: ['Technology Analyst', 'Graduate Software Engineer'],
    requiredSkills: ['Java', 'Python', 'SQL', 'DSA'],
  }),
  entry('HSBC', 'hsbc.com', [C.FINTECH], 'Global banking and financial services organization hiring software and data engineers.', {
    headquarters: 'London, UK',
    rolesOffered: ['Trainee Software Engineer', 'Data Analyst'],
    requiredSkills: ['Java', 'Python', 'SQL', 'Cloud'],
  }),
  entry('Deutsche Bank', 'db.com', [C.FINTECH], 'Global investment bank with technology engineering centers across Pune, Bengaluru, and Berlin.', {
    headquarters: 'Frankfurt, Germany',
    rolesOffered: ['Technology Analyst', 'Software Engineer'],
    requiredSkills: ['Java', 'React', 'SQL', 'DSA'],
  }),
  entry('UBS', 'ubs.com', [C.FINTECH], 'Global wealth management and investment banking firm running financial software platforms.', {
    headquarters: 'Zurich, Switzerland',
    rolesOffered: ['Software Engineer Analyst', 'Data Engineer'],
    requiredSkills: ['Java', 'Python', 'SQL', 'Linux'],
  }),
  entry('Wells Fargo', 'wellsfargo.com', [C.FINTECH], 'Multinational financial services institution operating major technology hubs in India & USA.', {
    headquarters: 'San Francisco, USA',
    rolesOffered: ['Program Associate', 'Software Engineer'],
    requiredSkills: ['Java', 'React', 'SQL', 'REST APIs'],
  }),
  entry('Citi', 'citi.com', [C.FINTECH], 'Global financial institution building digital banking, trading, and risk technology.', {
    aliases: ['Citibank', 'Citicorp'],
    headquarters: 'New York, USA',
    rolesOffered: ['Technology Analyst', 'Software Developer'],
    requiredSkills: ['Java', 'C++', 'SQL', 'OOP'],
  }),
  entry('Bank of America', 'bankofamerica.com', [C.FINTECH], 'Global banking institution hiring campus engineering analysts for financial platforms.', {
    headquarters: 'Charlotte, USA',
    rolesOffered: ['Software Engineer Analyst'],
    requiredSkills: ['Java', 'Python', 'SQL', 'DBMS'],
  }),
  entry('American Express', 'americanexpress.com', [C.FINTECH], 'Global payments and credit network powered by real-time fraud and data engineering.', {
    headquarters: 'New York, USA',
    rolesOffered: ['Software Engineer', 'Data Science Analyst'],
    requiredSkills: ['Java', 'Python', 'SQL', 'Machine Learning'],
  }),
  entry('Visa', 'visa.com', [C.FINTECH], 'Global digital payments network processing worldwide card and real-time transactions.', {
    headquarters: 'San Francisco, USA',
    rolesOffered: ['Software Engineer', 'Systems Engineer'],
    requiredSkills: ['Java', 'Go', 'DSA', 'SQL'],
  }),
  entry('Mastercard', 'mastercard.com', [C.FINTECH], 'Global payments technology network connecting consumers, issuers, and merchants.', {
    headquarters: 'Purchase, USA',
    rolesOffered: ['Software Development Engineer I', 'Data Analyst'],
    requiredSkills: ['Java', 'Spring Boot', 'React', 'SQL'],
  }),
  entry('Fiserv', 'fiserv.com', [C.FINTECH], 'Global financial services technology provider powering core banking and merchant acquiring.', {
    headquarters: 'Milwaukee, USA',
    rolesOffered: ['Technology Analyst', 'Software Engineer'],
    requiredSkills: ['Java', 'C#', 'SQL', 'REST APIs'],
  }),
  entry('Fidelity Investments', 'fidelity.com', [C.FINTECH], 'Financial services and asset management firm with strong enterprise engineering teams.', {
    headquarters: 'Boston, USA',
    rolesOffered: ['Executive Graduate Trainee', 'Full-Stack Software Engineer'],
    requiredSkills: ['Java', 'Angular', 'Python', 'SQL'],
  }),
  entry('BlackRock', 'blackrock.com', [C.FINTECH], 'Global asset management firm operating the Aladdin investment technology platform.', {
    headquarters: 'New York, USA',
    rolesOffered: ['Software Engineering Analyst', 'Financial Modeling Analyst'],
    requiredSkills: ['Java', 'Python', 'SQL', 'Data Analytics'],
  }),
  entry('State Street', 'statestreet.com', [C.FINTECH], 'Institutional financial services and investment servicing technology firm.', {
    headquarters: 'Boston, USA',
    rolesOffered: ['Associate Software Engineer'],
    requiredSkills: ['Java', 'SQL', 'Python'],
  }),
  entry('Northern Trust', 'northerntrust.com', [C.FINTECH], 'Asset servicing, wealth management, and banking technology company.', {
    headquarters: 'Chicago, USA',
    rolesOffered: ['Technical Analyst'],
    requiredSkills: ['Java', 'SQL', 'REST APIs'],
  }),
  entry('Capital One', 'capitalone.com', [C.FINTECH], 'Cloud-native banking and financial services company.', {
    headquarters: 'McLean, USA',
    rolesOffered: ['Associate Software Engineer', 'Data Analyst'],
    requiredSkills: ['Python', 'AWS', 'SQL', 'Go'],
  }),
  entry('Pine Labs', 'pinelabs.com', [C.FINTECH], 'Indian merchant commerce, POS terminal, and payments platform.', {
    headquarters: 'Noida, India',
    rolesOffered: ['Software Engineer', 'Embedded Developer'],
    requiredSkills: ['Java', 'C++', 'SQL', 'REST APIs'],
  }),
  entry('BharatPe', 'bharatpe.com', [C.FINTECH], 'Indian merchant QR payments, lending, and point-of-sale fintech company.', {
    headquarters: 'New Delhi, India',
    rolesOffered: ['SDE 1', 'Backend Engineer'],
    requiredSkills: ['Java', 'Go', 'SQL', 'DSA'],
  }),
  entry('BillDesk', 'billdesk.com', [C.FINTECH], 'Indian online payment gateway and recurring bill-payment infrastructure.', {
    headquarters: 'Mumbai, India',
    rolesOffered: ['Software Engineer'],
    requiredSkills: ['Java', 'SQL', 'DBMS'],
  }),
  entry('M2P Fintech', 'm2pfintech.com', [C.FINTECH], 'API infrastructure company powering card issuance and banking-as-a-service.', {
    headquarters: 'Chennai, India',
    rolesOffered: ['Software Engineer', 'Backend Developer'],
    requiredSkills: ['Java', 'Spring Boot', 'MySQL'],
  }),
  entry('Perfios', 'perfios.com', [C.FINTECH], 'Real-time credit decisioning and financial data aggregation SaaS platform.', {
    headquarters: 'Bengaluru, India',
    rolesOffered: ['Software Engineer', 'Data Engineer'],
    requiredSkills: ['Java', 'Python', 'SQL'],
  }),
  entry('Yubi', 'go-yubi.com', [C.FINTECH], 'Enterprise debt marketplace and institutional credit platform.', {
    headquarters: 'Chennai, India',
    rolesOffered: ['Software Engineer'],
    requiredSkills: ['Ruby', 'React', 'PostgreSQL'],
  }),
  entry('Navi', 'navi.com', [C.FINTECH], 'Digital consumer finance, mutual funds, and insurance technology firm.', {
    headquarters: 'Bengaluru, India',
    rolesOffered: ['SDE 1', 'Data Analyst'],
    requiredSkills: ['Java', 'Python', 'SQL', 'DSA'],
  }),
  entry('Jupiter', 'jupiter.money', [C.FINTECH], 'Indian digital banking and personal finance management app.', {
    headquarters: 'Mumbai, India',
    rolesOffered: ['Backend Engineer', 'Mobile Developer'],
    requiredSkills: ['Go', 'Kotlin', 'PostgreSQL'],
  }),
  entry('Fi Money', 'fi.money', [C.FINTECH], 'Consumer money management and digital banking platform for salaried professionals.', {
    headquarters: 'Bengaluru, India',
    rolesOffered: ['Software Engineer'],
    requiredSkills: ['Go', 'TypeScript', 'PostgreSQL'],
  }),
  entry('ICICI Bank', 'icicibank.com', [C.FINTECH], 'Major private-sector Indian bank hiring technology and analytics graduates.', {
    headquarters: 'Mumbai, India',
    rolesOffered: ['Management Trainee (Tech)', 'Data Analyst'],
    requiredSkills: ['SQL', 'Python', 'Java', 'Data Analytics'],
  }),
  entry('HDFC Bank', 'hdfcbank.com', [C.FINTECH], 'Leading Indian private bank deploying digital banking, payments, and risk analytics.', {
    headquarters: 'Mumbai, India',
    rolesOffered: ['Digital Engineering Trainee', 'Data Analyst'],
    requiredSkills: ['SQL', 'Python', 'Java'],
  }),
  entry('Axis Bank', 'axisbank.com', [C.FINTECH], 'Indian private-sector bank hiring campus engineers for digital banking and cloud teams.', {
    headquarters: 'Mumbai, India',
    rolesOffered: ['Graduate Engineer Trainee', 'Data Scientist'],
    requiredSkills: ['Java', 'Python', 'SQL'],
  }),
  entry('Kotak Mahindra Bank', 'kotak.com', [C.FINTECH], 'Indian financial services group building Kotak 811 and consumer banking apps.', {
    headquarters: 'Mumbai, India',
    rolesOffered: ['Software Engineer', 'Product Analyst'],
    requiredSkills: ['Java', 'React', 'SQL'],
  }),
  entry('SBI', 'sbi.co.in', [C.FINTECH], 'State Bank of India operating YONO digital banking and core financial systems.', {
    aliases: ['State Bank of India'],
    headquarters: 'Mumbai, India',
    rolesOffered: ['Assistant Manager (Systems)'],
    requiredSkills: ['DBMS', 'Networking', 'Java', 'SQL'],
  }),
  entry('Bajaj Finserv', 'bajajfinserv.in', [C.FINTECH], 'Indian non-banking finance, lending, and insurance digital platform.', {
    headquarters: 'Pune, India',
    rolesOffered: ['Unit Manager (IT)', 'Software Engineer', 'Data Analyst'],
    requiredSkills: ['Python', 'SQL', 'React', 'Cloud'],
  }),
  entry('Tata Capital', 'tatacapital.com', [C.FINTECH], 'Financial services arm of the Tata Group offering lending and digital finance.', {
    headquarters: 'Mumbai, India',
    rolesOffered: ['Graduate Trainee (Technology)'],
    requiredSkills: ['SQL', 'Python', 'Analytics'],
  }),

  // ==================== E. DATA ANALYTICS & BI ====================
  entry('Tredence', 'tredence.com', [C.DATA, C.AI], 'Data science and AI solutions company specializing in last-mile analytics adoption.', {
    headquarters: 'San Jose / Bengaluru',
    rolesOffered: ['Data Analyst', 'Data Scientist', 'Data Engineer'],
    requiredSkills: ['Python', 'SQL', 'Machine Learning', 'Spark'],
  }),
  entry('Fractal Analytics', 'fractal.ai', [C.DATA, C.AI], 'Enterprise AI and decision-intelligence company serving Fortune 500 enterprises.', {
    headquarters: 'Mumbai / New York',
    rolesOffered: ['Imagineer (Data Science)', 'Data Engineer', 'Analytics Consultant'],
    requiredSkills: ['Python', 'SQL', 'Statistics', 'Machine Learning'],
  }),
  entry('Tiger Analytics', 'tigeranalytics.com', [C.DATA, C.AI], 'Advanced analytics and AI consulting firm building data engineering pipelines.', {
    headquarters: 'Chennai / Santa Clara',
    rolesOffered: ['Analyst', 'Data Science Associate', 'Data Engineer'],
    requiredSkills: ['Python', 'SQL', 'Machine Learning', 'Power BI'],
  }),
  entry('Mu Sigma', 'mu-sigma.com', [C.DATA], 'Decision sciences and big-data analytics company.', {
    headquarters: 'Bengaluru, India',
    rolesOffered: ['Trainee Decision Scientist'],
    requiredSkills: ['Statistics', 'SQL', 'Python', 'Problem Solving'],
  }),
  entry('LatentView Analytics', 'latentview.com', [C.DATA], 'Digital analytics consulting and business intelligence firm.', {
    headquarters: 'Chennai, India',
    rolesOffered: ['Analyst', 'Data Engineer'],
    requiredSkills: ['SQL', 'Python', 'Tableau', 'Statistics'],
  }),
  entry('NielsenIQ', 'nielseniq.com', [C.DATA], 'Consumer intelligence and retail measurement data analytics company.', {
    headquarters: 'Chicago, USA',
    rolesOffered: ['Data Science Analyst', 'Software Engineer'],
    requiredSkills: ['Python', 'SQL', 'Statistics'],
  }),
  entry('Kantar', 'kantar.com', [C.DATA], 'Marketing data, consumer insight, and brand analytics consultancy.', {
    headquarters: 'London, UK',
    rolesOffered: ['Analytics Associate', 'Software Engineer'],
    requiredSkills: ['SQL', 'Python', 'Excel', 'Statistics'],
  }),
  entry('IQVIA', 'iqvia.com', [C.DATA, C.HEALTH], 'Healthcare clinical data, real-world evidence analytics, and life-science technology leader.', {
    headquarters: 'Durham, USA',
    rolesOffered: ['Associate Software Developer', 'Clinical Data Analyst'],
    requiredSkills: ['Python', 'SQL', 'Java', 'Statistics'],
  }),
  entry('ZS Associates', 'zs.com', [C.DATA], 'Management consulting and analytics technology firm serving life sciences and enterprise.', {
    headquarters: 'Evanston, USA',
    rolesOffered: ['Decision Analytics Associate', 'Business Technology Solutions Associate'],
    requiredSkills: ['SQL', 'Python', 'Case Study', 'Statistics'],
  }),
  entry('Gartner', 'gartner.com', [C.DATA], 'Global technological research and executive advisory company.', {
    headquarters: 'Stamford, USA',
    rolesOffered: ['Associate Software Engineer', 'Research Data Analyst'],
    requiredSkills: ['Java', 'Python', 'SQL', 'React'],
  }),
  entry('Forrester', 'forrester.com', [C.DATA], 'Market research and advisory firm helping business and technology leaders.', {
    headquarters: 'Cambridge, USA',
    rolesOffered: ['Research Analyst', 'Data Engineer'],
    requiredSkills: ['SQL', 'Python', 'Analytics'],
  }),
  entry('Nielsen', 'nielsen.com', [C.DATA], 'Global audience measurement, media data, and analytics company.', {
    headquarters: 'New York, USA',
    rolesOffered: ['Software Engineer', 'Data Scientist'],
    requiredSkills: ['Python', 'Java', 'SQL', 'Spark'],
  }),
  entry('S&P Global', 'spglobal.com', [C.DATA], 'Financial intelligence, credit ratings, market indices, and analytics platforms.', {
    headquarters: 'New York, USA',
    rolesOffered: ['Software Developer', 'Data Researcher'],
    requiredSkills: ['Python', 'C#', 'SQL', 'React'],
  }),
  entry("Moody's Analytics", 'moodys.com', [C.DATA], 'Financial risk analytics, economic modeling, and credit research software provider.', {
    headquarters: 'New York, USA',
    rolesOffered: ['Software Engineer', 'Quantitative Analyst'],
    requiredSkills: ['Python', 'Java', 'SQL', 'Statistics'],
  }),
  entry('Morningstar', 'morningstar.com', [C.DATA], 'Investment research, fund ratings, and financial data software platform.', {
    headquarters: 'Chicago, USA',
    rolesOffered: ['Software Engineer', 'Data Analyst'],
    requiredSkills: ['Java', 'React', 'Python', 'SQL'],
  }),
  entry('Quantiphi', 'quantiphi.com', [C.DATA, C.AI], 'Applied AI and cloud data engineering digital transformation partner.', {
    headquarters: 'Marlborough / Mumbai',
    rolesOffered: ['Machine Learning Engineer', 'Data Engineer', 'Framework Engineer'],
    requiredSkills: ['Python', 'Machine Learning', 'SQL', 'GCP'],
  }),
  entry('Course5 Intelligence', 'course5i.com', [C.DATA], 'Analytics and AI insights company focused on enterprise consumer intelligence.', {
    headquarters: 'Mumbai, India',
    rolesOffered: ['Data Analyst', 'ML Trainee'],
    requiredSkills: ['Python', 'SQL', 'NLP'],
  }),
  entry('Gramener', 'gramener.com', [C.DATA], 'Data science and visual storytelling analytics company.', {
    headquarters: 'Princeton / Hyderabad',
    rolesOffered: ['Data Science Engineer', 'Frontend Data Viz Developer'],
    requiredSkills: ['Python', 'JavaScript', 'SQL'],
  }),
  entry('Axtria', 'axtria.com', [C.DATA], 'Cloud software and commercial data analytics firm for life sciences.', {
    headquarters: 'Berkeley Heights, USA',
    rolesOffered: ['Analyst', 'Data Engineer'],
    requiredSkills: ['SQL', 'Python', 'Statistics'],
  }),
  entry('Absolutdata', 'absolutdata.com', [C.DATA], 'Decision intelligence and predictive analytics consulting company.', {
    headquarters: 'Alameda / Gurugram',
    rolesOffered: ['Business Analyst'],
    requiredSkills: ['SQL', 'Python', 'Statistics'],
  }),
  entry('Dunnhumby', 'dunnhumby.com', [C.DATA], 'Global customer data science company serving retail and consumer brands.', {
    headquarters: 'London, UK',
    rolesOffered: ['Applied Data Scientist', 'Software Engineer'],
    requiredSkills: ['Python', 'SQL', 'Spark'],
  }),
  entry('GfK', 'gfk.com', [C.DATA], 'Consumer market intelligence and analytics data platform.', {
    headquarters: 'Nuremberg, Germany',
    rolesOffered: ['Data Engineer', 'Software Analyst'],
    requiredSkills: ['Python', 'SQL'],
  }),
  entry('Dentsu', 'dentsu.com', [C.DATA], 'Global media, customer analytics, and marketing technology network.', {
    headquarters: 'Tokyo, Japan',
    rolesOffered: ['Data Analyst', 'Marketing Tech Engineer'],
    requiredSkills: ['Python', 'SQL', 'Power BI'],
  }),
  entry('Publicis Groupe', 'publicisgroupe.com', [C.DATA], 'Global marketing, media, data analytics, and digital transformation group.', {
    headquarters: 'Paris, France',
    rolesOffered: ['Data Analyst', 'Associate Technology Engineer'],
    requiredSkills: ['SQL', 'Python', 'JavaScript'],
  }),

  // ==================== F. AI, MACHINE LEARNING & GENERATIVE AI ====================
  entry('OpenAI', 'openai.com', [C.AI], 'AI research and deployment company behind GPT models and frontier reasoning systems.', {
    headquarters: 'San Francisco, USA',
    rolesOffered: ['Software Engineer', 'Research Engineer'],
    requiredSkills: ['Python', 'PyTorch', 'Distributed Systems', 'LLMs'],
  }),
  entry('Anthropic', 'anthropic.com', [C.AI], 'AI safety and research company developing the Claude family of language models.', {
    headquarters: 'San Francisco, USA',
    rolesOffered: ['Member of Technical Staff', 'Research Engineer'],
    requiredSkills: ['Python', 'PyTorch', 'Distributed Systems', 'LLMs'],
  }),
  entry('Google DeepMind', 'deepmind.google', [C.AI], 'AI research laboratory advancing frontier models, scientific AI, and Gemini systems.', {
    website: 'https://deepmind.google',
    headquarters: 'London, UK',
    rolesOffered: ['Research Engineer', 'Research Scientist'],
    requiredSkills: ['Python', 'Deep Learning', 'JAX', 'Mathematics'],
  }),
  entry('Cohere', 'cohere.com', [C.AI], 'Enterprise large language models, embeddings, and retrieval platform provider.', {
    headquarters: 'Toronto, Canada',
    rolesOffered: ['ML Engineer', 'Backend Engineer'],
    requiredSkills: ['Python', 'NLP', 'RAG', 'Embeddings'],
  }),
  entry('Mistral AI', 'mistral.ai', [C.AI], 'Frontier open-weight and enterprise generative AI model company.', {
    headquarters: 'Paris, France',
    rolesOffered: ['ML Engineer', 'Inference Systems Engineer'],
    requiredSkills: ['Python', 'CUDA', 'PyTorch', 'LLMs'],
  }),
  entry('Hugging Face', 'huggingface.co', [C.AI], 'Open-source AI collaboration hub, Transformers ecosystem, and model hosting platform.', {
    headquarters: 'New York, USA',
    rolesOffered: ['ML Engineer', 'Open Source Engineer'],
    requiredSkills: ['Python', 'Transformers', 'PyTorch', 'JavaScript'],
  }),
  entry('Databricks', 'databricks.com', [C.AI, C.DATA], 'Unified data lakehouse and generative AI engineering platform built around Apache Spark.', {
    headquarters: 'San Francisco, USA',
    rolesOffered: ['Software Engineer', 'Solutions Architect'],
    requiredSkills: ['Scala', 'Python', 'Distributed Systems', 'SQL'],
  }),
  entry('DataRobot', 'datarobot.com', [C.AI], 'Enterprise AI platform for automated machine learning, MLOps, and predictive governance.', {
    headquarters: 'Boston, USA',
    rolesOffered: ['Software Engineer', 'Applied AI Engineer'],
    requiredSkills: ['Python', 'Machine Learning', 'Docker'],
  }),
  entry('Scale AI', 'scale.com', [C.AI], 'AI data foundry providing evaluation, RLHF, and training datasets for frontier models.', {
    headquarters: 'San Francisco, USA',
    rolesOffered: ['Software Engineer', 'ML Engineer'],
    requiredSkills: ['Python', 'TypeScript', 'React', 'LLMs'],
  }),
  entry('Palantir', 'palantir.com', [C.AI], 'Enterprise data integration, Foundry ontology, and AI decision software company.', {
    headquarters: 'Denver, USA',
    rolesOffered: ['Forward Deployed Software Engineer', 'Software Engineer'],
    requiredSkills: ['Java', 'Python', 'TypeScript', 'Distributed Systems'],
  }),
  entry('Snowflake', 'snowflake.com', [C.AI, C.DATA], 'Cloud data warehouse, AI data cloud, and distributed analytics platform.', {
    headquarters: 'Bozeman, USA',
    rolesOffered: ['Software Engineer', 'Database Systems Engineer'],
    requiredSkills: ['C++', 'Java', 'SQL', 'Distributed Systems'],
  }),
  entry('C3 AI', 'c3.ai', [C.AI], 'Enterprise AI application platform serving industrial, energy, and defense deployments.', {
    headquarters: 'Redwood City, USA',
    rolesOffered: ['Software Engineer', 'Data Scientist'],
    requiredSkills: ['JavaScript', 'Python', 'Machine Learning'],
  }),
  entry('UiPath', 'uipath.com', [C.AI], 'Enterprise robotic process automation and AI workflow agent platform.', {
    headquarters: 'New York, USA',
    rolesOffered: ['Software Engineer', 'Automation Developer'],
    requiredSkills: ['C#', 'Python', 'REST APIs', 'LLMs'],
  }),
  entry('Automation Anywhere', 'automationanywhere.com', [C.AI], 'Cloud-native intelligent automation and process orchestration software.', {
    headquarters: 'San Jose, USA',
    rolesOffered: ['Software Engineer', 'QA Engineer'],
    requiredSkills: ['Java', 'Python', 'React', 'SQL'],
  }),

  // ==================== G. SEMICONDUCTOR, ELECTRONICS & EMBEDDED ====================
  entry('Texas Instruments', 'ti.com', [C.SEMI], 'Analog and embedded processing semiconductor designer powering industrial and automotive chips.', {
    headquarters: 'Dallas, USA',
    rolesOffered: ['Analog Design Engineer', 'Embedded Software Engineer', 'Digital Design Engineer'],
    requiredSkills: ['C', 'Verilog', 'Analog Circuits', 'Computer Architecture'],
  }),
  entry('Broadcom', 'broadcom.com', [C.SEMI], 'Global semiconductor and infrastructure software designer for networking, storage, and Wi-Fi chips.', {
    headquarters: 'Palo Alto, USA',
    rolesOffered: ['R&D ASIC Engineer', 'Firmware Engineer'],
    requiredSkills: ['C', 'Verilog', 'Computer Architecture', 'Linux'],
  }),
  entry('Micron Technology', 'micron.com', [C.SEMI], 'Global memory and storage semiconductor manufacturer producing DRAM and NAND flash.', {
    headquarters: 'Boise, USA',
    rolesOffered: ['Firmware Engineer', 'Memory Design Engineer', 'Data Engineer'],
    requiredSkills: ['C', 'Python', 'VLSI', 'DBMS'],
  }),
  entry('ARM', 'arm.com', [C.SEMI], 'Semiconductor IP and CPU architecture company powering smartphones, servers, and embedded devices.', {
    headquarters: 'Cambridge, UK',
    rolesOffered: ['Graduate Hardware Engineer', 'Compiler/Systems Engineer'],
    requiredSkills: ['C', 'C++', 'Computer Architecture', 'Assembly'],
  }),
  entry('MediaTek', 'mediatek.com', [C.SEMI], 'Fabless semiconductor company designing mobile SoCs, smart TV, and connectivity chipsets.', {
    headquarters: 'Hsinchu, Taiwan',
    rolesOffered: ['Embedded Software Engineer', 'Modem Engineer'],
    requiredSkills: ['C', 'C++', 'Operating Systems', 'Computer Networks'],
  }),
  entry('NXP Semiconductors', 'nxp.com', [C.SEMI], 'Automotive, industrial IoT, and secure connectivity semiconductor company.', {
    headquarters: 'Eindhoven, Netherlands',
    rolesOffered: ['Systems Design Engineer', 'Embedded Software Engineer'],
    requiredSkills: ['C', 'C++', 'RTOS', 'Computer Architecture'],
  }),
  entry('Infineon', 'infineon.com', [C.SEMI], 'Power semiconductor, automotive microcontroller, and IoT security chipmaker.', {
    headquarters: 'Neubiberg, Germany',
    rolesOffered: ['Graduate Firmware Engineer', 'VLSI Verification Engineer'],
    requiredSkills: ['C', 'Verilog', 'Embedded Systems'],
  }),
  entry('STMicroelectronics', 'st.com', [C.SEMI], 'European semiconductor manufacturer producing STM32 microcontrollers, sensors, and power chips.', {
    headquarters: 'Plan-les-Ouates, Switzerland',
    rolesOffered: ['Embedded Applications Engineer', 'IC Design Engineer'],
    requiredSkills: ['C', 'Embedded Systems', 'VLSI'],
  }),
  entry('Analog Devices', 'analog.com', [C.SEMI], 'High-performance analog, mixed-signal, and DSP integrated circuit company.', {
    headquarters: 'Wilmington, USA',
    rolesOffered: ['DSP Software Engineer', 'Hardware Design Engineer'],
    requiredSkills: ['C', 'Python', 'Signal Processing'],
  }),
  entry('Renesas Electronics', 'renesas.com', [C.SEMI], 'Automotive microcontroller, analog, and embedded systems semiconductor supplier.', {
    headquarters: 'Tokyo, Japan',
    rolesOffered: ['Embedded Firmware Engineer'],
    requiredSkills: ['C', 'Embedded Systems', 'RTOS'],
  }),
  entry('Marvell Technology', 'marvell.com', [C.SEMI], 'Data-infrastructure semiconductor solutions for cloud, AI accelerators, and 5G carriers.', {
    headquarters: 'Wilmington, USA',
    rolesOffered: ['ASIC Design Engineer', 'Firmware Software Engineer'],
    requiredSkills: ['C', 'SystemVerilog', 'Linux', 'Networking'],
  }),
  entry('Synopsys', 'synopsys.com', [C.SEMI], 'Electronic design automation (EDA) software, semiconductor IP, and chip verification leader.', {
    headquarters: 'Sunnyvale, USA',
    rolesOffered: ['R&D Engineer', 'Applications Engineer'],
    requiredSkills: ['C++', 'DSA', 'Verilog', 'Linux'],
  }),
  entry('Cadence Design Systems', 'cadence.com', [C.SEMI], 'Computational software and EDA tools for integrated circuit and PCB design.', {
    headquarters: 'San Jose, USA',
    rolesOffered: ['Software Engineer', 'Product Validation Engineer'],
    requiredSkills: ['C++', 'Python', 'DSA', 'VLSI'],
  }),
  entry('Siemens EDA', 'sw.siemens.com', [C.SEMI], 'Electronic design automation and IC verification suite (formerly Mentor Graphics).', {
    headquarters: 'Wilsonville, USA',
    rolesOffered: ['Member Consulting Staff', 'EDA Software Developer'],
    requiredSkills: ['C++', 'Python', 'DSA', 'Linux'],
  }),
  entry('Tata Elxsi', 'tataelxsi.com', [C.SEMI], 'Design and embedded engineering partner across automotive, media, and healthcare.', {
    headquarters: 'Bengaluru, India',
    rolesOffered: ['Engineer (Embedded / AI)'],
    requiredSkills: ['C', 'C++', 'Python', 'Embedded Systems'],
  }),
  entry('Bosch', 'bosch.com', [C.SEMI, C.AUTO], 'Global mobility technology, automotive ECU software, and industrial IoT engineering company.', {
    aliases: ['Bosch Global Software Technologies', 'BGSW'],
    headquarters: 'Gerlingen, Germany',
    rolesOffered: ['Associate Software Engineer', 'Embedded Systems Engineer'],
    requiredSkills: ['C', 'C++', 'Python', 'AUTOSAR'],
  }),
  entry('Continental', 'continental.com', [C.SEMI, C.AUTO], 'Automotive electronics, ADAS perception, and vehicle software supplier.', {
    headquarters: 'Hanover, Germany',
    rolesOffered: ['Graduate Engineer Trainee', 'Embedded Software Engineer'],
    requiredSkills: ['C', 'C++', 'Embedded Linux'],
  }),
  entry('Aptiv', 'aptiv.com', [C.SEMI], 'Vehicle architecture, active safety, and autonomous mobility technology supplier.', {
    headquarters: 'Dublin, Ireland',
    rolesOffered: ['Embedded Software Engineer'],
    requiredSkills: ['C', 'C++', 'RTOS'],
  }),
  entry('Valeo', 'valeo.com', [C.SEMI], 'Automotive electrification, ADAS sensors, and thermal systems supplier.', {
    headquarters: 'Paris, France',
    rolesOffered: ['Software Integration Engineer'],
    requiredSkills: ['C', 'Embedded Systems', 'AUTOSAR'],
  }),
  entry('Visteon', 'visteon.com', [C.SEMI], 'Automotive digital cockpit electronics and connected vehicle software supplier.', {
    headquarters: 'Van Buren Township, USA',
    rolesOffered: ['Embedded Developer'],
    requiredSkills: ['C++', 'Android Automotive', 'Linux'],
  }),
  entry('Sasken Technologies', 'sasken.com', [C.SEMI], 'Product engineering and digital embedded services provider.', {
    headquarters: 'Bengaluru, India',
    rolesOffered: ['Associate Software Engineer'],
    requiredSkills: ['C', 'C++', 'Android'],
  }),

  // ==================== H. AUTOMOTIVE, AEROSPACE & INDUSTRIAL ====================
  entry('Tata Motors', 'tatamotors.com', [C.AUTO], 'Indian automotive manufacturer building passenger, EV, and commercial mobility platforms.', {
    headquarters: 'Mumbai, India',
    rolesOffered: ['Graduate Engineer Trainee', 'EV Software Engineer'],
    requiredSkills: ['Mechanical/Electrical Core', 'C++', 'Python'],
  }),
  entry('Mahindra', 'mahindra.com', [C.AUTO], 'Indian automotive, farm equipment, and electric SUV engineering group.', {
    aliases: ['Mahindra & Mahindra'],
    headquarters: 'Mumbai, India',
    rolesOffered: ['Graduate Engineer Trainee'],
    requiredSkills: ['Core Engineering', 'Python', 'Data Analytics'],
  }),
  entry('Mercedes-Benz', 'mercedes-benz.com', [C.AUTO], 'Luxury automotive engineering and MBRDI software R&D organization.', {
    aliases: ['MBRDI'],
    headquarters: 'Stuttgart, Germany',
    rolesOffered: ['Software Engineer', 'CAE/CAD Engineer'],
    requiredSkills: ['C++', 'Java', 'Python', 'ADAS'],
  }),
  entry('BMW', 'bmw.com', [C.AUTO], 'Premium automotive manufacturer and connected-car software innovator.', {
    headquarters: 'Munich, Germany',
    rolesOffered: ['Software Engineer', 'Data Engineer'],
    requiredSkills: ['Java', 'Python', 'Cloud'],
  }),
  entry('Volkswagen', 'volkswagen.com', [C.AUTO], 'Global automotive group operating digital vehicle software and enterprise IT hubs.', {
    headquarters: 'Wolfsburg, Germany',
    rolesOffered: ['Graduate Software Developer'],
    requiredSkills: ['Java', 'Python', 'SQL'],
  }),
  entry('Audi', 'audi.com', [C.AUTO], 'Automotive manufacturer advancing electric platforms and infotainment software.', {
    headquarters: 'Ingolstadt, Germany',
    rolesOffered: ['Software Developer'],
    requiredSkills: ['C++', 'Python'],
  }),
  entry('Renault Nissan', 'alliance-2022.com', [C.AUTO], 'Global automotive engineering alliance operating RNTBCI R&D hubs in India.', {
    aliases: ['RNTBCI'],
    headquarters: 'Chennai / Paris / Yokohama',
    rolesOffered: ['Graduate Engineer Trainee'],
    requiredSkills: ['C', 'Python', 'CAD'],
  }),
  entry('Hyundai', 'hyundai.com', [C.AUTO], 'Automotive manufacturer developing connected mobility and EV powertrains.', {
    headquarters: 'Seoul, South Korea',
    rolesOffered: ['Graduate Engineer Trainee'],
    requiredSkills: ['Embedded Systems', 'Python'],
  }),
  entry('Toyota', 'global.toyota', [C.AUTO], 'Global automotive leader advancing hybrid, EV, and connected mobility platforms.', {
    headquarters: 'Toyota City, Japan',
    rolesOffered: ['Engineer Trainee'],
    requiredSkills: ['C++', 'Core Engineering'],
  }),
  entry('Honda', 'global.honda', [C.AUTO], 'Global mobility manufacturer spanning automobiles, motorcycles, and R&D.', {
    headquarters: 'Tokyo, Japan',
    rolesOffered: ['Graduate Engineer Trainee'],
    requiredSkills: ['Core Engineering', 'C'],
  }),
  entry('Ford', 'ford.com', [C.AUTO], 'Automotive manufacturer operating global vehicle software and data analytics centers.', {
    headquarters: 'Dearborn, USA',
    rolesOffered: ['Software Engineer', 'Data Analyst'],
    requiredSkills: ['Java', 'React', 'Python', 'GCP'],
  }),
  entry('General Motors', 'gm.com', [C.AUTO], 'Automotive manufacturer developing Ultifi software platforms and electric vehicles.', {
    headquarters: 'Detroit, USA',
    rolesOffered: ['Software Developer'],
    requiredSkills: ['Java', 'C++', 'Python'],
  }),
  entry('Siemens', 'siemens.com', [C.AUTO], 'Global industrial automation, smart infrastructure, and digital twin software company.', {
    headquarters: 'Munich, Germany',
    rolesOffered: ['Graduate Trainee Engineer', 'Software Developer'],
    requiredSkills: ['C++', 'Python', 'Java', 'IoT'],
  }),
  entry('ABB', 'abb.com', [C.AUTO], 'Electrification, industrial robotics, and automation technology leader.', {
    headquarters: 'Zurich, Switzerland',
    rolesOffered: ['Graduate Engineer Trainee', 'Control Systems Engineer'],
    requiredSkills: ['C++', 'Python', 'PLC/SCADA'],
  }),
  entry('Schneider Electric', 'se.com', [C.AUTO], 'Energy management, industrial automation, and EcoStruxure IoT software company.', {
    headquarters: 'Rueil-Malmaison, France',
    rolesOffered: ['Graduate Engineer Trainee', 'Full-Stack Developer'],
    requiredSkills: ['C#', 'JavaScript', 'Embedded Systems'],
  }),
  entry('Honeywell', 'honeywell.com', [C.AUTO], 'Aerospace avionics, building automation, and industrial control technology company.', {
    headquarters: 'Charlotte, USA',
    rolesOffered: ['Software Engineer I', 'Embedded Engineer'],
    requiredSkills: ['C', 'C++', 'Python', 'Java'],
  }),
  entry('GE Aerospace', 'geaerospace.com', [C.AUTO], 'Commercial and defense aircraft engines, avionics, and propulsion systems company.', {
    headquarters: 'Evendale, USA',
    rolesOffered: ['Edison Engineering Development Program', 'Software Engineer'],
    requiredSkills: ['Python', 'C++', 'Mechanical/Aerospace Core'],
  }),
  entry('Airbus', 'airbus.com', [C.AUTO], 'Global commercial aircraft and aerospace engineering manufacturer.', {
    headquarters: 'Leiden / Toulouse',
    rolesOffered: ['Associate Engineer', 'Flight Software Engineer'],
    requiredSkills: ['Python', 'C++', 'Aerospace Core'],
  }),
  entry('Boeing', 'boeing.com', [C.AUTO], 'Aerospace manufacturer designing commercial jetliners, avionics, and defense systems.', {
    headquarters: 'Arlington, USA',
    rolesOffered: ['Software Engineer', 'Aerospace Engineer'],
    requiredSkills: ['C++', 'Java', 'Python'],
  }),
  entry('Collins Aerospace', 'collinsaerospace.com', [C.AUTO], 'Aerospace avionics, cabin systems, and mission-critical flight software provider.', {
    headquarters: 'Charlotte, USA',
    rolesOffered: ['Graduate Engineer Trainee'],
    requiredSkills: ['C', 'C++', 'RTOS'],
  }),
  entry('Rolls-Royce', 'rolls-royce.com', [C.AUTO], 'Power systems and aerospace jet-engine engineering company.', {
    headquarters: 'London, UK',
    rolesOffered: ['Graduate Engineering Programme'],
    requiredSkills: ['Python', 'Simulation', 'Mechanical Core'],
  }),
  entry('Caterpillar', 'caterpillar.com', [C.AUTO], 'Heavy machinery, autonomous mining fleets, and industrial telemetry software manufacturer.', {
    headquarters: 'Irving, USA',
    rolesOffered: ['Associate Software Engineer', 'Embedded Systems Engineer'],
    requiredSkills: ['C++', 'Java', 'Python', 'Embedded Systems'],
  }),
  entry('John Deere', 'deere.com', [C.AUTO], 'Precision agriculture machinery, autonomy, and telematics software manufacturer.', {
    headquarters: 'Moline, USA',
    rolesOffered: ['Graduate Engineer Trainee (IT / Embedded)'],
    requiredSkills: ['Java', 'React', 'Python', 'C++'],
  }),
  entry('Cummins', 'cummins.com', [C.AUTO], 'Powertrain, diesel/hydrogen engines, and industrial generator manufacturer.', {
    headquarters: 'Columbus, USA',
    rolesOffered: ['Graduate Engineer Trainee'],
    requiredSkills: ['C', 'MATLAB', 'Mechanical Core'],
  }),
  entry('Emerson', 'emerson.com', [C.AUTO], 'Industrial automation, process control software, and instrumentation manufacturer.', {
    headquarters: 'St. Louis, USA',
    rolesOffered: ['Software Engineer Trainee'],
    requiredSkills: ['C#', 'C++', 'SQL'],
  }),
  entry('Rockwell Automation', 'rockwellautomation.com', [C.AUTO], 'Industrial automation, PLC software, and smart manufacturing technology provider.', {
    headquarters: 'Milwaukee, USA',
    rolesOffered: ['Associate Software Engineer'],
    requiredSkills: ['C++', 'C#', 'Python'],
  }),
  entry('Quest Global', 'quest-global.com', [C.AUTO], 'Global product engineering services company across aerospace, rail, and semiconductors.', {
    headquarters: 'Singapore',
    rolesOffered: ['Trainee Engineer'],
    requiredSkills: ['C', 'C++', 'Python'],
  }),

  // ==================== I. E-COMMERCE, RETAIL & LOGISTICS ====================
  entry('AJIO', 'ajio.com', [C.ECOM], 'Fashion and lifestyle e-commerce platform operated by Reliance Retail.', {
    headquarters: 'Bengaluru / Mumbai, India',
    rolesOffered: ['Software Engineer', 'Frontend Engineer'],
    requiredSkills: ['React', 'Java', 'SQL'],
  }),
  entry('Tata CLiQ', 'tatacliq.com', [C.ECOM], 'Omnichannel lifestyle and luxury retail e-commerce platform.', {
    headquarters: 'Mumbai, India',
    rolesOffered: ['SDE 1'],
    requiredSkills: ['Java', 'React', 'SQL'],
  }),
  entry('BigBasket', 'bigbasket.com', [C.ECOM], 'Indian online grocery and scheduled/express delivery platform.', {
    headquarters: 'Bengaluru, India',
    rolesOffered: ['SDE 1', 'Data Analyst'],
    requiredSkills: ['Python', 'Django', 'SQL', 'DSA'],
  }),
  entry('Blinkit', 'blinkit.com', [C.ECOM], 'Indian quick-commerce platform delivering groceries and essentials in minutes.', {
    headquarters: 'Gurugram, India',
    rolesOffered: ['SDE 1', 'Data Analyst'],
    requiredSkills: ['Go', 'Python', 'React', 'SQL'],
  }),
  entry('Zepto', 'zeptonow.com', [C.ECOM], 'Rapid 10-minute quick-commerce delivery platform in India.', {
    headquarters: 'Mumbai / Bengaluru, India',
    rolesOffered: ['Software Engineer', 'Backend Engineer'],
    requiredSkills: ['Go', 'Java', 'DSA', 'SQL'],
  }),
  entry('Ecom Express', 'ecomexpress.in', [C.ECOM], 'E-commerce logistics, fulfillment, and parcel delivery provider in India.', {
    headquarters: 'Gurugram, India',
    rolesOffered: ['Software Engineer'],
    requiredSkills: ['Python', 'Java', 'SQL'],
  }),
  entry('XpressBees', 'xpressbees.com', [C.ECOM], 'End-to-end Indian e-commerce supply chain and express delivery company.', {
    headquarters: 'Pune, India',
    rolesOffered: ['Software Engineer', 'Data Analyst'],
    requiredSkills: ['Java', 'SQL', 'Node.js'],
  }),
  entry('DHL', 'dhl.com', [C.ECOM], 'Global logistics, express shipping, and supply-chain operations leader.', {
    headquarters: 'Bonn, Germany',
    rolesOffered: ['Graduate IT Trainee', 'Data Analyst'],
    requiredSkills: ['Java', 'Python', 'SQL'],
  }),
  entry('FedEx', 'fedex.com', [C.ECOM], 'Global courier, freight logistics, and route-optimization technology company.', {
    headquarters: 'Memphis, USA',
    rolesOffered: ['Associate Software Engineer'],
    requiredSkills: ['Java', 'Spring Boot', 'Angular', 'SQL'],
  }),
  entry('UPS', 'ups.com', [C.ECOM], 'Global package delivery and logistics optimization corporation.', {
    headquarters: 'Atlanta, USA',
    rolesOffered: ['Software Developer'],
    requiredSkills: ['C#', 'Java', 'SQL'],
  }),
  entry('Maersk', 'maersk.com', [C.ECOM], 'Integrated container shipping, ports, and global supply-chain technology leader.', {
    headquarters: 'Copenhagen, Denmark',
    rolesOffered: ['Software Engineer', 'Data Engineer'],
    requiredSkills: ['Java', 'Go', 'React', 'Azure'],
  }),
  entry('Shiprocket', 'shiprocket.in', [C.ECOM], 'Indian e-commerce shipping aggregator and logistics automation SaaS platform.', {
    headquarters: 'New Delhi, India',
    rolesOffered: ['Software Engineer', 'Frontend Engineer'],
    requiredSkills: ['PHP', 'Node.js', 'React', 'MySQL'],
  }),

  // ==================== J. CYBERSECURITY & NETWORKING ====================
  entry('Palo Alto Networks', 'paloaltonetworks.com', [C.CYBER], 'Global cybersecurity company building next-generation firewalls, Prisma Cloud, and Cortex.', {
    headquarters: 'Santa Clara, USA',
    rolesOffered: ['Software Engineer', 'Security Researcher'],
    requiredSkills: ['Python', 'Go', 'C', 'Computer Networks', 'Security'],
  }),
  entry('CrowdStrike', 'crowdstrike.com', [C.CYBER], 'Cloud-native endpoint protection, threat intelligence, and Falcon cybersecurity platform.', {
    headquarters: 'Austin, USA',
    rolesOffered: ['Software Engineer', 'Cloud Security Engineer'],
    requiredSkills: ['Go', 'Python', 'C++', 'Linux'],
  }),
  entry('Fortinet', 'fortinet.com', [C.CYBER], 'Cybersecurity appliances, FortiGate firewalls, and secure SD-WAN software provider.', {
    headquarters: 'Sunnyvale, USA',
    rolesOffered: ['Software Development Engineer', 'QA Network Engineer'],
    requiredSkills: ['C', 'Python', 'Computer Networks', 'Linux'],
  }),
  entry('Check Point Software', 'checkpoint.com', [C.CYBER], 'Network, cloud, and endpoint security architecture provider.', {
    headquarters: 'Tel Aviv / San Carlos',
    rolesOffered: ['Security Engineer', 'C/C++ Developer'],
    requiredSkills: ['C', 'C++', 'Networking'],
  }),
  entry('Zscaler', 'zscaler.com', [C.CYBER], 'Zero-trust cloud security exchange securing enterprise users and workloads.', {
    headquarters: 'San Jose, USA',
    rolesOffered: ['Software Engineer', 'Cloud Security Engineer'],
    requiredSkills: ['C', 'Go', 'Python', 'Computer Networks'],
  }),
  entry('Sophos', 'sophos.com', [C.CYBER], 'Managed cybersecurity, endpoint detection, and firewall software provider.', {
    headquarters: 'Abingdon, UK',
    rolesOffered: ['Software Engineer', 'Threat Analyst'],
    requiredSkills: ['C++', 'Python', 'Linux'],
  }),
  entry('Trend Micro', 'trendmicro.com', [C.CYBER], 'Enterprise cloud, network, and endpoint cybersecurity leader.', {
    headquarters: 'Tokyo, Japan',
    rolesOffered: ['Software Engineer'],
    requiredSkills: ['C++', 'Python', 'Security'],
  }),
  entry('Juniper Networks', 'juniper.net', [C.CYBER], 'AI-native enterprise networking, routing, switching, and WAN systems company.', {
    headquarters: 'Sunnyvale, USA',
    rolesOffered: ['Software Engineer', 'Network Engineer'],
    requiredSkills: ['C', 'Python', 'Computer Networks', 'Linux'],
  }),
  entry('Akamai', 'akamai.com', [C.CYBER, C.TELECOM], 'Distributed edge compute, global CDN, and cloud web application security provider.', {
    headquarters: 'Cambridge, USA',
    rolesOffered: ['Software Engineer', 'Site Reliability Engineer'],
    requiredSkills: ['C++', 'Python', 'Go', 'Computer Networks'],
  }),
  entry('Okta', 'okta.com', [C.CYBER], 'Enterprise identity, SSO, MFA, and access-management cloud platform.', {
    headquarters: 'San Francisco, USA',
    rolesOffered: ['Software Engineer'],
    requiredSkills: ['Java', 'React', 'OAuth2/OIDC', 'Security'],
  }),
  entry('CyberArk', 'cyberark.com', [C.CYBER], 'Identity security leader specializing in privileged access management.', {
    headquarters: 'Newton, USA',
    rolesOffered: ['Software Engineer'],
    requiredSkills: ['Go', 'Python', 'C#', 'Security'],
  }),
  entry('Qualys', 'qualys.com', [C.CYBER], 'Cloud vulnerability management, compliance, and security telemetry platform.', {
    headquarters: 'Foster City, USA',
    rolesOffered: ['Software Engineer', 'Security Software Developer'],
    requiredSkills: ['Java', 'C++', 'Python', 'Linux'],
  }),
  entry('Rapid7', 'rapid7.com', [C.CYBER], 'Cloud security risk, threat detection, and vulnerability analytics company.', {
    headquarters: 'Boston, USA',
    rolesOffered: ['Software Engineer'],
    requiredSkills: ['Python', 'Java', 'React', 'Security'],
  }),
  entry('SentinelOne', 'sentinelone.com', [C.CYBER], 'Autonomous AI endpoint and cloud workload cybersecurity company.', {
    headquarters: 'Mountain View, USA',
    rolesOffered: ['Backend Engineer', 'Security Engineer'],
    requiredSkills: ['Python', 'Go', 'Linux', 'C++'],
  }),
  entry('F5', 'f5.com', [C.CYBER], 'Application delivery controllers, API security, and multi-cloud networking leader.', {
    headquarters: 'Seattle, USA',
    rolesOffered: ['Software Engineer'],
    requiredSkills: ['C', 'Python', 'Go', 'Computer Networks'],
  }),
  entry('Netskope', 'netskope.com', [C.CYBER], 'Cloud access security broker (CASB) and SASE zero-trust security leader.', {
    headquarters: 'Santa Clara, USA',
    rolesOffered: ['Software Engineer', 'Systems Engineer'],
    requiredSkills: ['C++', 'Go', 'Python', 'Networking'],
  }),
  entry('Securonix', 'securonix.com', [C.CYBER], 'Cloud-native SIEM, security analytics, and UEBA platform provider.', {
    headquarters: 'Addison, USA',
    rolesOffered: ['Software Engineer', 'Big Data Engineer'],
    requiredSkills: ['Java', 'Spark', 'Kafka', 'SQL'],
  }),
  entry('Trellix', 'trellix.com', [C.CYBER], 'Extended detection and response (XDR) enterprise cybersecurity platform.', {
    headquarters: 'San Jose, USA',
    rolesOffered: ['Software Development Engineer'],
    requiredSkills: ['C++', 'Python', 'Linux'],
  }),

  // ==================== K. HEALTHCARE, PHARMA & HEALTHTECH ====================
  entry('Medtronic', 'medtronic.com', [C.HEALTH], 'Global medical device and surgical robotics engineering company.', {
    headquarters: 'Dublin, Ireland',
    rolesOffered: ['Software Engineer', 'Biomedical Systems Engineer'],
    requiredSkills: ['C++', 'Python', 'Embedded Systems'],
  }),
  entry('Siemens Healthineers', 'siemens-healthineers.com', [C.HEALTH], 'Medical imaging, diagnostics hardware, and clinical AI software innovator.', {
    headquarters: 'Erlangen, Germany',
    rolesOffered: ['Design & Development Engineer', 'Medical Imaging Software Engineer'],
    requiredSkills: ['C++', 'C#', 'Python', 'Computer Vision'],
  }),
  entry('Philips Healthcare', 'philips.com', [C.HEALTH], 'Health technology company building diagnostic imaging, patient monitoring, and clinical informatics.', {
    aliases: ['Philips'],
    headquarters: 'Amsterdam, Netherlands',
    rolesOffered: ['Software Technologist I', 'Embedded Developer'],
    requiredSkills: ['C++', 'Java', 'Python', 'DSA'],
  }),
  entry('GE HealthCare', 'gehealthcare.com', [C.HEALTH], 'Precision medical imaging, ultrasound, monitoring, and clinical cloud software leader.', {
    headquarters: 'Chicago, USA',
    rolesOffered: ['Edison Engineering Trainee', 'Software Engineer'],
    requiredSkills: ['C++', 'Python', 'Java', 'React'],
  }),
  entry('Roche', 'roche.com', [C.HEALTH], 'Pharmaceuticals and diagnostic laboratory software/biotech technology pioneer.', {
    headquarters: 'Basel, Switzerland',
    rolesOffered: ['Data Scientist', 'Software Engineer'],
    requiredSkills: ['Python', 'SQL', 'Cloud'],
  }),
  entry('Pfizer', 'pfizer.com', [C.HEALTH], 'Global biopharmaceutical research, clinical analytics, and digital enterprise engineering firm.', {
    headquarters: 'New York, USA',
    rolesOffered: ['Digital Technology Analyst'],
    requiredSkills: ['Python', 'SQL', 'React'],
  }),
  entry('AstraZeneca', 'astrazeneca.com', [C.HEALTH], 'Biopharmaceutical company operating global clinical R&D IT and AI informatics centers.', {
    headquarters: 'Cambridge, UK',
    rolesOffered: ['Graduate IT Associate', 'Data Engineer'],
    requiredSkills: ['Python', 'AWS', 'SQL'],
  }),
  entry('Novartis', 'novartis.com', [C.HEALTH], 'Pharmaceutical company advancing computational drug discovery and biomedical data science.', {
    headquarters: 'Basel, Switzerland',
    rolesOffered: ['Associate Data Scientist', 'IT Analyst'],
    requiredSkills: ['Python', 'SQL', 'Machine Learning'],
  }),
  entry('Johnson & Johnson', 'jnj.com', [C.HEALTH], 'Global medtech, pharmaceuticals, and healthcare technology corporation.', {
    headquarters: 'New Brunswick, USA',
    rolesOffered: ['Technology Leadership Development Program'],
    requiredSkills: ['Python', 'SQL', 'Cloud'],
  }),
  entry('Optum', 'optum.com', [C.HEALTH], 'Health services, clinical analytics, and healthcare platform engineering company.', {
    headquarters: 'Eden Prairie, USA',
    rolesOffered: ['Software Engineer', 'Data Engineer', 'Analyst'],
    requiredSkills: ['Java', 'React', 'Python', 'SQL'],
  }),
  entry('UnitedHealth Group', 'unitedhealthgroup.com', [C.HEALTH], 'Diversified healthcare and health-tech organization parent to Optum and UnitedHealthcare.', {
    headquarters: 'Minnetonka, USA',
    rolesOffered: ['Technology Development Program Associate'],
    requiredSkills: ['Java', 'SQL', 'Python'],
  }),
  entry('PharmEasy', 'pharmeasy.in', [C.HEALTH], 'Indian online pharmacy, teleconsultation, and diagnostics platform.', {
    headquarters: 'Mumbai, India',
    rolesOffered: ['SDE 1', 'Backend Engineer'],
    requiredSkills: ['Go', 'Node.js', 'React', 'SQL'],
  }),
  entry('Tata 1mg', '1mg.com', [C.HEALTH], 'Indian digital consumer health platform for medicines, lab tests, and doctor care.', {
    headquarters: 'Gurugram, India',
    rolesOffered: ['Software Development Engineer', 'Data Analyst'],
    requiredSkills: ['Python', 'React', 'Go', 'SQL'],
  }),
  entry('Apollo Hospitals Technology', 'apollohospitals.com', [C.HEALTH], 'Digital health, EHR, and telemedicine technology arm of Apollo Hospitals.', {
    aliases: ['Apollo 24/7', 'Apollo Hospitals'],
    headquarters: 'Chennai, India',
    rolesOffered: ['Software Engineer', 'Product Analyst'],
    requiredSkills: ['React', 'Node.js', 'SQL'],
  }),
  entry('Innovaccer', 'innovaccer.com', [C.HEALTH], 'Healthcare data activation cloud unifying clinical records across providers.', {
    headquarters: 'San Francisco / Noida',
    rolesOffered: ['Software Engineer', 'Data Engineer'],
    requiredSkills: ['Python', 'React', 'SQL', 'AWS'],
  }),
  entry('HealthPlix', 'healthplix.com', [C.HEALTH], 'AI-powered electronic medical record (EMR) platform for Indian doctors.', {
    headquarters: 'Bengaluru, India',
    rolesOffered: ['Software Engineer', 'Backend Developer'],
    requiredSkills: ['Node.js', 'React', 'SQL'],
  }),

  // ==================== L. TELECOMMUNICATIONS & CLOUD INFRASTRUCTURE ====================
  entry('Airtel', 'airtel.in', [C.TELECOM], 'Global telecom operator running 5G networks, broadband, and Airtel Xtelify digital engineering.', {
    aliases: ['Bharti Airtel'],
    headquarters: 'New Delhi, India',
    rolesOffered: ['Young Technical Leader', 'Software Engineer', 'Network Engineer'],
    requiredSkills: ['Java', 'Python', 'Go', 'Computer Networks'],
  }),
  entry('Vodafone Idea', 'myvi.in', [C.TELECOM], 'Indian telecommunications operator building 4G/5G network and customer platforms.', {
    aliases: ['Vi'],
    headquarters: 'Mumbai, India',
    rolesOffered: ['Graduate Engineer Trainee'],
    requiredSkills: ['Computer Networks', 'Telecom', 'SQL'],
  }),
  entry('Ericsson', 'ericsson.com', [C.TELECOM], 'Global telecommunications networking, 5G RAN, and cloud core software vendor.', {
    headquarters: 'Stockholm, Sweden',
    rolesOffered: ['Graduate Engineer Trainee', 'R&D Software Engineer'],
    requiredSkills: ['C++', 'Java', 'Python', 'Computer Networks'],
  }),
  entry('Nokia', 'nokia.com', [C.TELECOM], 'Telecommunications infrastructure, optical networking, and 5G core software company.', {
    headquarters: 'Espoo, Finland',
    rolesOffered: ['Student Trainee', 'R&D Network Engineer'],
    requiredSkills: ['C', 'C++', 'Python', 'Linux', 'Networking'],
  }),
  entry('DigitalOcean', 'digitalocean.com', [C.TELECOM], 'Developer-friendly cloud infrastructure platform for virtual machines, Kubernetes, and managed DBs.', {
    headquarters: 'New York, USA',
    rolesOffered: ['Software Engineer', 'Site Reliability Engineer'],
    requiredSkills: ['Go', 'React', 'Linux', 'Kubernetes'],
  }),
  entry('Equinix', 'equinix.com', [C.TELECOM], 'Global digital infrastructure and carrier-neutral colocation data-center interconnection leader.', {
    headquarters: 'Redwood City, USA',
    rolesOffered: ['Software Engineer', 'Infrastructure Engineer'],
    requiredSkills: ['Java', 'Go', 'Networking', 'Cloud'],
  }),
  entry('Red Hat', 'redhat.com', [C.TELECOM], 'Enterprise open-source Linux, OpenShift Kubernetes, and hybrid-cloud software company.', {
    headquarters: 'Raleigh, USA',
    rolesOffered: ['Associate Software Engineer', 'Quality Engineer'],
    requiredSkills: ['Linux', 'Go', 'Python', 'Kubernetes'],
  }),
  entry('Samsung Semiconductor', 'semiconductor.samsung.com', [C.SEMI, C.TELECOM], 'Memory, foundry, and mobile system-LSI semiconductor R&D division of Samsung Electronics.', {
    aliases: ['SSIR', 'Samsung Networks'],
    website: 'https://semiconductor.samsung.com',
    headquarters: 'Hwaseong / Bengaluru',
    rolesOffered: ['R&D Engineer', 'ASIC/VLSI Engineer', '5G Software Engineer'],
    requiredSkills: ['C', 'C++', 'Verilog', 'DSA', 'Computer Architecture'],
  }),
];
