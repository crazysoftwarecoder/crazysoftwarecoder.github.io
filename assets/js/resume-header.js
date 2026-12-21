// Password for CV access
const CV_PASSWORD = 'getcvonline';

// Store the correct resume URL globally
let correctResumeUrl = '/resume/AshwanthFernando-Global.pdf';

// Check if user has already authenticated in this session
function isAuthenticated() {
  return sessionStorage.getItem('cv_authenticated') === 'true';
}

// Prompt for password and verify
function promptPassword() {
  const password = prompt('Please enter the password to access the CV:');
  if (password === CV_PASSWORD) {
    sessionStorage.setItem('cv_authenticated', 'true');
    return true;
  } else if (password !== null) {
    alert('Incorrect password. Please try again.');
    return false;
  }
  return false;
}

// Handle resume link clicks with password protection
function handleResumeClick(e) {
  e.preventDefault();
  e.stopPropagation();
  
  // Check if already authenticated
  if (!isAuthenticated()) {
    if (!promptPassword()) {
      return false;
    }
  }
  
  // Use the globally stored correct resume URL
  const baseUrl = window.location.origin;
  const fullUrl = baseUrl + correctResumeUrl;
  
  console.log(`Opening resume: ${fullUrl}`);
  
  // Open the resume
  window.open(fullUrl, '_blank');
  return true;
}

// Resume served per visitor country; everyone else gets the Global (US) resume
const RESUME_BY_COUNTRY = {
  AU: '/resume/AshwanthFernando-Australia.pdf',
  GB: '/resume/AshwanthFernando-UK.pdf'
};
const GLOBAL_RESUME = '/resume/AshwanthFernando-Global.pdf';

// Map a timezone to a country code (fallback when IP lookups fail)
function countryFromTimezone() {
  try {
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    if (timezone.startsWith('Australia/')) return 'AU';
    if (timezone === 'Europe/London') return 'GB';
  } catch (e) {
    console.log('Timezone detection failed:', e);
  }
  return null;
}

// Detect country and set the correct resume URL
async function detectCountryAndSetResume() {
  let countryCode = null;
  let detectionMethod = 'default';

  // Method 1: IP-based detection
  try {
    const response = await fetch('https://ipapi.co/json/');
    if (response.ok) {
      const data = await response.json();
      countryCode = data.country_code || null;
      detectionMethod = 'ipapi.co';
    }
  } catch (error) {
    console.log('Primary IP detection failed:', error);
  }

  // Method 2: alternative IP API
  if (!countryCode) {
    try {
      const altResponse = await fetch('https://ipwho.is/');
      if (altResponse.ok) {
        const altData = await altResponse.json();
        countryCode = altData.country_code || null;
        detectionMethod = 'ipwho.is';
      }
    } catch (altError) {
      console.log('Alternative IP API also failed:', altError);
    }
  }

  // Method 3: timezone
  if (!countryCode) {
    countryCode = countryFromTimezone();
    if (countryCode) detectionMethod = 'timezone';
  }

  correctResumeUrl = RESUME_BY_COUNTRY[countryCode] || GLOBAL_RESUME;
  console.log(`Detected country ${countryCode} via ${detectionMethod}; serving ${correctResumeUrl}`);
  return countryCode;
}

// Set up password protection on all resume links
function setupPasswordProtection() {
  // Find the main resume link
  const resumeLink = document.getElementById('resume-link');
  
  if (resumeLink) {
    // Update the href to show the correct URL (for right-click copy link, etc.)
    resumeLink.setAttribute('href', correctResumeUrl);
    
    // Remove any existing click handlers by cloning
    const newLink = resumeLink.cloneNode(true);
    newLink.setAttribute('href', correctResumeUrl);
    resumeLink.parentNode.replaceChild(newLink, resumeLink);
    
    // Add password protection click handler
    newLink.addEventListener('click', handleResumeClick);
    
    console.log(`Password protection enabled for resume link: ${correctResumeUrl}`);
  }

  // Also protect any other resume links on the page
  document.querySelectorAll('a[href*="resume"]').forEach(link => {
    if (link.id !== 'resume-link' && link.href.includes('AshwanthFernando')) {
      const currentHref = link.getAttribute('href');
      
      // Clone to remove existing handlers
      const newLink = link.cloneNode(true);
      newLink.setAttribute('href', correctResumeUrl);
      link.parentNode.replaceChild(newLink, link);
      
      // Add password protection
      newLink.addEventListener('click', handleResumeClick);
      
      console.log(`Password protection enabled for additional resume link`);
    }
  });
}

// Initialize everything
async function init() {
  console.log('Initializing resume protection...');
  
  // First, detect the country and set the correct URL
  await detectCountryAndSetResume();
  
  // Then set up password protection with the correct URL
  setupPasswordProtection();
  
  console.log('Resume protection initialized successfully');
}

// Run when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  // DOM already loaded
  init();
}
