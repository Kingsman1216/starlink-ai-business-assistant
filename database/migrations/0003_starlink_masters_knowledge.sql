-- Seed the approved public business profile and service information for the
-- existing STARLINK MASTERS workspace. Safe to re-run: document titles are unique per tenant.
UPDATE business_profiles
SET
  trading_name = 'STARLINK MASTERS',
  business_category = 'Computer and digital solutions',
  description = 'STARLINK MASTERS (under MJONIS SERVICE PROVIDERS) provides computer, technology, digital, training, administrative and related support services in Kenya.',
  public_phone = '0718905020',
  public_email = 'starlinkmasters@gmail.com',
  physical_address = 'MARIA COMPLEX, GROUND FLOOR, ROOM 10, BUMALA, KENYA',
  business_hours_json = '{"monday":"06:00-22:00","tuesday":"06:00-22:00","wednesday":"06:00-22:00","thursday":"06:00-22:00","friday":"06:00-22:00","saturday":"06:00-22:00","sunday":"06:00-22:00"}',
  updated_at = datetime('now')
WHERE tenant_id IN (
  SELECT id FROM tenants WHERE lower(name) = lower('STARLINK MASTERS')
);

INSERT INTO knowledge_documents
  (id, tenant_id, title, content, source_type, status, created_by, created_at, updated_at)
SELECT
  'starlink-masters-services-v1',
  t.id,
  'STARLINK MASTERS - Services and Courses',
  'BUSINESS IDENTITY
Trading name: STARLINK MASTERS.
Legal/parent business: MJONIS SERVICE PROVIDERS.
Main activity: Computer and digital solutions.
Location: Bumala, Kenya.

SERVICES
1. Phone and computer services: mobile phone repair, phone software flashing, computer support and troubleshooting, and sale of computers and accessories.
2. CCTV and connectivity: CCTV installation, Wi-Fi installation, internet and networking support.
3. Cyber and online services: assistance with KRA services, eCitizen services, ArdhiSasa services, passport application support and other online computer services.
4. Office and productivity support: printing, document preparation support, computer literacy assistance, and help with Excel, QuickBooks, SPSS and Tableau.
5. Data and technical services: data analysis, statistical analysis, graphics and digital content support, and programming-related assistance.
6. Training and tutoring: online computer literacy courses, AI and web development training, Excel for work and business, and data analysis foundations.
7. Business and administrative support: assistance with insurance and financial information, document support such as affidavits, sales agreements and certified-copy processes, and Safaricom Buy Goods Till creation or name-conversion assistance.
8. Other support: delivery-related freelance services and technology-related consultations.

CUSTOMER GUIDANCE
Ask what service the customer needs and collect a short description of the problem or task. Do not promise a repair outcome, government approval, course completion, delivery time, or service availability without confirmation by a staff member. Do not invent prices, quotations, warranties, turnaround times or stock status. For services requiring official government or third-party systems, explain that STARLINK MASTERS provides assistance and that final decisions or approvals belong to the relevant provider.',
  'manual',
  'published',
  NULL,
  datetime('now'),
  datetime('now')
FROM tenants t
WHERE lower(t.name) = lower('STARLINK MASTERS')
AND NOT EXISTS (
  SELECT 1 FROM knowledge_documents d
  WHERE d.tenant_id = t.id
    AND d.title = 'STARLINK MASTERS - Services and Courses'
);

INSERT INTO knowledge_documents
  (id, tenant_id, title, content, source_type, status, created_by, created_at, updated_at)
SELECT
  'starlink-masters-contact-v1',
  t.id,
  'STARLINK MASTERS - Contact, Location and Hours',
  'PUBLIC CONTACT DETAILS
WhatsApp / phone: 0718905020
Email: starlinkmasters@gmail.com

PHYSICAL LOCATION
MARIA COMPLEX, GROUND FLOOR, ROOM 10, BUMALA, KENYA.

BUSINESS HOURS
Daily, Monday to Sunday: 6:00 AM to 10:00 PM (East Africa Time).

The assistant may share these contact details and location when asked. If a customer needs a confirmed appointment, exact service availability or a quotation, offer to capture the enquiry for the business team. Do not claim that a message or call has been sent.',
  'manual',
  'published',
  NULL,
  datetime('now'),
  datetime('now')
FROM tenants t
WHERE lower(t.name) = lower('STARLINK MASTERS')
AND NOT EXISTS (
  SELECT 1 FROM knowledge_documents d
  WHERE d.tenant_id = t.id
    AND d.title = 'STARLINK MASTERS - Contact, Location and Hours'
);
