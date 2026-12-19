// Authentication browser tests use only intercepted login responses; no Backend account is used.
// Usage: BASE=http://127.0.0.1:3000 node tests/e2e/auth.e2e.mjs
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const BASE = process.env.BASE || 'http://127.0.0.1:3000';
const browser = await chromium.launch({ ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}), args: ['--no-sandbox'] });
const results = [];
const check = (name, ok, detail = '') => { results.push({ name, ok }); console.log(`${ok ? 'PASS' : 'FAIL'} - ${name}${detail ? ' :: ' + detail : ''}`); };
const block = async (name, fn) => { try { await fn() } catch (error) { check(`${name} (aborted)`, false, error.message.split('\n')[0]) } };
const validSession = (mustChangePassword = false) => ({
  accessToken: 'mock-e2e-access-token',
  tokenType: 'Bearer',
  expiresAt: new Date(Date.now() + 120000).toISOString(),
  mustChangePassword,
});
const validCurrentUser = (mustChangePassword = false) => ({
  userId: 'mock-e2e-user-id',
  employeeId: null,
  username: 'mock-user',
  fullName: null,
  roles: [],
  permissions: [],
  accessScope: { departments: [], projects: [] },
  mustChangePassword,
});
const employeeViewer = () => ({
  ...validCurrentUser(),
  permissions: ['HR.EMPLOYEE.VIEW'],
  accessScope: {
    departments: [{
      departmentId: 2,
      departmentCode: 'OPS',
      departmentName: 'Operations',
      roles: [],
      permissions: ['HR.EMPLOYEE.VIEW'],
    }],
    projects: [],
  },
});
const employeeDetailsUser = (
  permissions = ['HR.EMPLOYEE.VIEW'],
  organizationPermissions = permissions,
) => ({
  ...validCurrentUser(),
  employeeId: 31,
  permissions: organizationPermissions,
  accessScope: {
    departments: [{
      departmentId: 2,
      departmentCode: 'OPS',
      departmentName: 'Operations',
      roles: [],
      permissions,
    }],
    projects: [],
  },
});
const employeeListItem = {
  employeeId: 45,
  employeeNumber: 'E-45',
  fullName: 'Scoped Employee',
  departmentName: 'Operations',
  jobTitle: 'Analyst',
  employmentStatus: 'ACTIVE',
};
const employeeDetailsResponse = (departmentCode = 'OPS') => ({
  employeeId: 45,
  personId: 450,
  employeeNumber: 'E-45',
  fullName: 'Scoped Employee',
  birthDate: '1990-04-15',
  nationalNumberMasked: '******7890',
  email: 'employee@example.test',
  phone: '+10000000000',
  history: [{
    aspect: 'Position',
    code: 'ANL',
    name: 'Analyst',
    effectiveFrom: '2020-06-01',
    effectiveTo: null,
    changeReason: 'Initial hire',
  }],
  employment: {
    employmentPeriodId: 4501,
    startDate: '2020-06-01',
    endDate: null,
    departmentCode,
    departmentName: departmentCode === 'OPS' ? 'Operations' : 'Finance',
    positionCode: 'ANL',
    positionName: 'Senior Analyst',
    jobTitle: 'Analyst',
    employmentTypeCode: 'FULL_TIME',
    employmentTypeName: 'Full time',
    workPatternCode: 'STANDARD',
    statusCode: 'ACTIVE',
    statusName: 'Active',
  },
});
const employeeHistoryResponse = (employeeId = 45) => ({
  employeeId,
  employeeNumber: `E-${employeeId}`,
  periods: [{
    employmentPeriodId: 4501,
    startDate: '2020-06-01',
    endDate: null,
    separationReason: null,
  }],
  timeline: [{
    aspect: 'Position',
    employmentPeriodId: 4501,
    code: 'ANL',
    name: 'Analyst',
    changeType: 'Assignment',
    effectiveFrom: '2020-06-01',
    effectiveTo: null,
    reason: 'Initial hire',
    recordedAt: '2020-06-01T10:00:00Z',
  }],
});
const employeeDocumentResponse = {
  documentId: 44,
  fileId: 900,
  documentType: 'CONTRACT',
  title: 'Employment contract',
  fileStatus: 'ACTIVE',
  currentVersion: {
    fileVersionId: 901,
    versionNumber: 2,
    fileName: 'contract.pdf',
    contentType: 'application/pdf',
    sizeBytes: 1200,
    status: 'AVAILABLE',
    uploadedAt: '2026-01-20T10:00:00Z',
  },
};
const recruitmentManager = () => ({
  ...validCurrentUser(),
  employeeId: 31,
  permissions: ['HR.RECRUITMENT.MANAGE'],
  accessScope: {
    departments: [{
      departmentId: 2,
      departmentCode: 'OPS',
      departmentName: 'Operations',
      roles: [],
      permissions: ['HR.RECRUITMENT.MANAGE'],
    }],
    projects: [],
  },
});
const hrPermissionUser = (permissions) => ({
  ...validCurrentUser(),
  employeeId: 31,
  permissions: [],
  accessScope: {
    departments: [{
      departmentId: 2,
      departmentCode: 'OPS',
      departmentName: 'Operations',
      roles: [],
      permissions,
    }],
    projects: [],
  },
});
const newPage = async (width = 1280) => {
  const page = await browser.newPage({ viewport: { width, height: 900 } });
  page.currentUserResponse = { status: 200, body: validCurrentUser() };
  page.currentUserCalls = 0;
  await page.route('**/api/auth/me', async (route) => {
    page.currentUserCalls += 1;
    const result = typeof page.currentUserResponse === 'function'
      ? page.currentUserResponse()
      : page.currentUserResponse;
    if (result.abort) {
      await route.abort('failed');
      return;
    }
    await route.fulfill({
      status: result.status,
      contentType: 'application/json',
      body: JSON.stringify(result.body),
    });
  });
  await page.route('**/api/notifications**', async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === '/api/notifications/unread-count') {
      await route.fulfill({ status: 200, contentType: 'application/json', body: '0' });
    } else if (url.pathname === '/api/notifications' && route.request().method() === 'GET') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ items: [], page: 1, pageSize: 10, totalCount: 0, unreadCount: 0 }),
      });
    } else {
      await route.fulfill({ status: 200, body: '' });
    }
  });
  return page;
};
const mockLogin = async (page, response, delay = 0) => {
  let requests = 0;
  await page.route('**/api/auth/login', async (route) => {
    requests += 1;
    if (delay) await new Promise((resolve) => setTimeout(resolve, delay));
    await route.fulfill({
      status: response.status,
      contentType: 'application/json',
      body: JSON.stringify(response.body),
    });
  });
  return () => requests;
};
const signInToEmployees = async (page) => {
  await mockLogin(page, { status: 200, body: validSession() });
  await page.goto(`${BASE}/`);
  await page.fill('#auth-user-name', 'mock-user');
  await page.fill('#auth-password', 'mock-password');
  await page.click('[data-testid="login-submit"]');
  await page.waitForURL('**/employees');
  await page.locator('.employee-table').waitFor();
};

await block('unauthenticated route and empty form', async () => {
  const page = await newPage();
  const requestCount = await mockLogin(page, { status: 200, body: validSession() });
  await page.goto(`${BASE}/projects/atlas`);
  await page.waitForSelector('.auth-form');
  check('protected project route redirects to the root sign-in page', new URL(page.url()).pathname === '/', page.url());
  check('protected page content is not rendered', (await page.locator('.dashboard-page,.projects-table').count()) === 0);
  check('sign-in page does not link to activation or vacancy preview', await page.locator('a[href="/activate-account"],a[href="/vacancies"]').count() === 0);
  await page.click('[data-testid="login-submit"]');
  check('empty username is rejected accessibly', (await page.locator('#auth-user-name').getAttribute('aria-invalid')) === 'true');
  check('empty password is rejected accessibly', (await page.locator('#auth-password').getAttribute('aria-invalid')) === 'true');
  check('empty form sends no request', requestCount() === 0);
  await page.goto(`${BASE}/login`);
  check('/login remains an alias to the root sign-in page', new URL(page.url()).pathname === '/' && (await page.locator('.auth-form').count()) === 1);
  await page.close();
});

await block('mock login, protected redirect, and local logout', async () => {
  const page = await newPage();
  let sentBody;
  let requests = 0;
  let currentUserAuthorization;
  page.on('request', (request) => {
    if (new URL(request.url()).pathname === '/api/auth/me') {
      currentUserAuthorization = request.headers().authorization;
    }
  });
  await page.route('**/api/auth/login', async (route) => {
    requests += 1;
    sentBody = JSON.parse(route.request().postData() || '{}');
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(validSession()) });
  });
  await page.goto(`${BASE}/projects?new=1`);
  await page.fill('#auth-user-name', 'mock-user');
  await page.fill('#auth-password', 'mock-password');
  await page.click('[data-testid="login-submit"]');
  await page.waitForURL('**/access-denied');
  await page.waitForSelector('#access-denied-title');
  check('login lands on the explicit access-verification state, not the dashboard',
    new URL(page.url()).pathname === '/access-denied'
      && (await page.locator('#access-denied-title').count()) === 1
      && (await page.locator('.dashboard-page,.projects-table,.nav-stack').count()) === 0);
  check('current-user request uses the access token and displays the verified account',
    currentUserAuthorization === 'Bearer mock-e2e-access-token'
      && (await page.locator('[role="status"]').innerText()).includes('mock-user'));
  check('login verifies the current user once', page.currentUserCalls === 1);
  check('POST body matches contract without extra fields', JSON.stringify(sentBody) === JSON.stringify({ userName: 'mock-user', password: 'mock-password' }));
  check('login request is sent once', requests === 1);
  check('legacy demo pages remain inaccessible after login', (await page.locator('.dashboard-page,.projects-table,.nav-stack').count()) === 0);
  await page.goto(`${BASE}/dashboard`);
  await page.waitForURL('**/access-denied');
  check('unmapped protected paths resolve to the explicit access-verification state',
    new URL(page.url()).pathname === '/access-denied'
      && (await page.locator('.dashboard-page,.projects-table,.nav-stack').count()) === 0);
  const callsBeforeRestore = page.currentUserCalls;
  await page.reload();
  await page.waitForURL('**/access-denied');
  await page.waitForFunction(() => document.querySelector('[role="status"]')?.textContent.includes('mock-user'));
  check('restored sessions re-fetch the current user before remaining authenticated',
    page.currentUserCalls > callsBeforeRestore && (await page.locator('[role="status"]').innerText()).includes('mock-user'),
    `calls=${page.currentUserCalls}, path=${new URL(page.url()).pathname}`);
  const featureRequests = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.pathname.startsWith('/api/') && !['/api/auth/me', '/api/auth/login'].includes(url.pathname)) {
      featureRequests.push(url.pathname);
    }
  });
  for (const path of ['/recruitment', '/hiring-requests', '/employees']) {
    await page.goto(`${BASE}${path}`);
    await page.waitForSelector('#access-denied-title');
    check(`${path} stays closed without a matching scoped permission`,
      new URL(page.url()).pathname === path
        && (await page.locator('.dashboard-page,.projects-table,.nav-stack').count()) === 0
        && (await page.locator('.auth-error[role="alert"]').innerText()).includes('لا تتضمن صلاحيات'));
  }
  check('denied feature routes do not load protected feature data', featureRequests.length === 0);
  await page.goto(`${BASE}/access-denied`);
  const stored = await page.evaluate(() => JSON.parse(sessionStorage.getItem('iomsto-auth-session') || 'null'));
  check('session token is stored without the password', stored?.accessToken === 'mock-e2e-access-token' && !JSON.stringify(stored).includes('mock-password'));
  await page.click('[data-testid="signout"]');
  await page.waitForURL('**/');
  await page.waitForSelector('.auth-form');
  check('logout clears the local session', await page.evaluate(() => sessionStorage.getItem('iomsto-auth-session') === null));
  check('logout returns to sign-in without server logout request', requests === 1);
  await page.close();
});

await block('scoped employee permission opens only the permitted module', async () => {
  const page = await newPage();
  page.currentUserResponse = { status: 200, body: employeeViewer() };
  let employeeAuthorization;
  await page.route('**/api/employees**', async (route) => {
    employeeAuthorization = route.request().headers().authorization;
    const url = new URL(route.request().url());
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(url.pathname === '/api/employees/search'
        ? { items: [], page: 1, pageSize: 20, totalCount: 0, totalPages: 0 }
        : []),
    });
  });
  await mockLogin(page, { status: 200, body: validSession() });
  await page.goto(`${BASE}/`);
  await page.fill('#auth-user-name', 'mock-user');
  await page.fill('#auth-password', 'mock-password');
  await page.click('[data-testid="login-submit"]');
  await page.waitForURL('**/employees');
  await page.waitForSelector('h1');
  check('a scoped employee-view permission selects the employees module, not a demo dashboard',
    new URL(page.url()).pathname === '/employees'
      && (await page.locator('h1').innerText()).includes('الموظفون')
      && await page.locator('.dashboard-page').count() === 0);
  check('employee list request uses Bearer authorization', employeeAuthorization === 'Bearer mock-e2e-access-token');
  check('feature navigation contains only the permitted module',
    (await page.locator('.backend-feature-nav a').allTextContents()).join(' ').includes('الموظفون')
      && await page.locator('.backend-feature-nav a').count() === 1);
  await page.goto(`${BASE}/recruitment`);
  await page.waitForSelector('#access-denied-title');
  check('a different HR module remains closed without its own scoped permission',
    new URL(page.url()).pathname === '/recruitment' && await page.locator('.auth-error[role="alert"]').innerText().then((text) => text.includes('لا تتضمن صلاحيات')));
  await page.close();
});

await block('verified workspace notifications use secured Backend operations', async () => {
  const page = await newPage();
  page.currentUserResponse = { status: 200, body: employeeViewer() };
  const requests = [];
  await page.route('**/api/employees/search**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ items: [], page: 1, pageSize: 20, totalCount: 0, totalPages: 0 }),
    });
  });
  await page.route('**/api/notifications**', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    requests.push({ method: request.method(), pathname: url.pathname, authorization: request.headers().authorization });
    if (url.pathname === '/api/notifications/unread-count') {
      await route.fulfill({ status: 200, contentType: 'application/json', body: '2' });
    } else if (url.pathname === '/api/notifications' && request.method() === 'GET') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          items: [{ id: 8, type: 'WORKFLOW', title: 'Review required', body: 'A request needs attention.', createdAt: '2026-02-01T10:00:00Z' }],
          page: 1,
          pageSize: 10,
          totalCount: 1,
          unreadCount: 2,
        }),
      });
    } else {
      await route.fulfill({ status: 200, body: '' });
    }
  });
  await signInToEmployees(page);
  await page.locator('.notification-count').waitFor();
  check('unread count is read from the Backend', await page.locator('.notification-count').innerText() === '2');
  await page.getByTestId('notification-toggle').click();
  check('popover renders the returned Backend notification', await page.getByText('Review required').count() === 1
    && await page.getByText('A request needs attention.').count() === 1);
  check('preview-only notifications are not rendered in the verified workspace',
    await page.getByText('إشعار تجريبي').count() === 0);
  await page.getByRole('button', { name: 'تحديد كمقروء' }).click();
  await page.waitForFunction(() => document.querySelector('.notification-count')?.textContent === '1');
  check('mark-read calls the secured endpoint and updates the count only after success',
    requests.some((request) => request.method === 'POST' && request.pathname === '/api/notifications/8/read')
      && await page.locator('.notification-count').innerText() === '1');
  await page.getByRole('button', { name: 'تحديد الكل كمقروء' }).click();
  await page.waitForSelector('.notification-count', { state: 'detached' });
  check('mark-all calls the secured endpoint and clears the unread badge after success',
    requests.some((request) => request.method === 'POST' && request.pathname === '/api/notifications/read-all'));
  check('notification requests include the active Bearer session',
    requests.length > 0 && requests.every((request) => request.authorization === 'Bearer mock-e2e-access-token'));
  await page.close();
});

await block('notification authorization failures are not shown as an empty inbox', async () => {
  const page = await newPage();
  page.currentUserResponse = { status: 200, body: employeeViewer() };
  await page.route('**/api/employees/search**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ items: [], page: 1, pageSize: 20, totalCount: 0, totalPages: 0 }),
    });
  });
  await page.route('**/api/notifications**', async (route) => {
    await route.fulfill({
      status: 403,
      contentType: 'application/problem+json',
      body: JSON.stringify({ title: 'Forbidden' }),
    });
  });
  await signInToEmployees(page);
  await page.getByTestId('notification-toggle').click();
  await page.locator('.notification-error[role="alert"]').waitFor();
  check('a 403 is displayed as an authorization error, not as an empty inbox',
    await page.locator('.notification-error[role="alert"]').count() === 1
      && await page.getByText('لا توجد إشعارات.').count() === 0);
  await page.close();
});

await block('notification page navigation follows Backend pagination metadata', async () => {
  const page = await newPage();
  page.currentUserResponse = { status: 200, body: employeeViewer() };
  const pageRequests = [];
  await page.route('**/api/employees/search**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ items: [], page: 1, pageSize: 20, totalCount: 0, totalPages: 0 }),
    });
  });
  await page.route('**/api/notifications**', async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === '/api/notifications/unread-count') {
      await route.fulfill({ status: 200, contentType: 'application/json', body: '21' });
      return;
    }
    if (url.pathname === '/api/notifications' && route.request().method() === 'GET') {
      const requestedPage = Number(url.searchParams.get('page') ?? 1);
      pageRequests.push({ page: requestedPage, pageSize: Number(url.searchParams.get('pageSize') ?? 0) });
      const items = requestedPage === 1
        ? Array.from({ length: 20 }, (_, index) => ({ id: index + 1, title: `Notification ${index + 1}` }))
        : [{ id: 21, title: 'Notification 21' }];
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ items, page: requestedPage, pageSize: 20, totalCount: 21, unreadCount: 21 }),
      });
      return;
    }
    await route.fulfill({ status: 200, body: '' });
  });
  await signInToEmployees(page);
  await page.getByTestId('notification-toggle').click();
  await page.getByRole('button', { name: 'التالي' }).waitFor();
  check('first notification page requests the documented page size and displays server paging metadata',
    pageRequests.some((request) => request.page === 1 && request.pageSize === 20)
      && await page.getByText('صفحة 1 من 2').count() === 1
      && await page.locator('.backend-notification-item').count() === 20);
  await page.getByRole('button', { name: 'التالي' }).click();
  await page.getByText('Notification 21').waitFor();
  check('next notifications page is fetched and its single remaining item is shown',
    pageRequests.some((request) => request.page === 2 && request.pageSize === 20)
      && await page.getByText('صفحة 2 من 2').count() === 1
      && await page.locator('.backend-notification-item').count() === 1);
  await page.close();
});

await block('employee list follows backend paging metadata and resets page for filters', async () => {
  const page = await newPage();
  page.currentUserResponse = { status: 200, body: employeeDetailsUser() };
  const requests = [];
  const allEmployees = Array.from({ length: 45 }, (_, index) => ({
    ...employeeListItem,
    employeeId: index + 1,
    employeeNumber: `E-${index + 1}`,
    fullName: `Employee ${index + 1}`,
    employmentStatus: (index + 1) % 2 === 0 ? 'ACTIVE' : 'INACTIVE',
  }));
  await page.route('**/api/employees/search**', async (route) => {
    const url = new URL(route.request().url());
    requests.push(url);
    const query = url.searchParams.get('Query') ?? '';
    const requestedPage = Number(url.searchParams.get('Page') ?? 1);
    const requestedPageSize = Number(url.searchParams.get('PageSize') ?? 20);
    let items = allEmployees;
    if (query === 'duplicates') {
      items = [{ ...employeeListItem, employeeId: 999, employeeNumber: 'E-999' },
        { ...employeeListItem, employeeId: 999, employeeNumber: 'E-999' }];
    } else if (query === 'pages-only') {
      items = allEmployees.slice(0, 25);
    } else if (query === 'no-metadata') {
      items = [allEmployees[0]];
    } else if (query) {
      items = items.filter((employee) => employee.fullName.includes(query));
    }
    const departmentCode = url.searchParams.get('DepartmentCode');
    const statusCode = url.searchParams.get('StatusCode');
    if (departmentCode) items = items.filter((employee) => departmentCode === 'OPS');
    if (statusCode) items = items.filter((employee) => employee.employmentStatus === statusCode);
    const totalCount = query === 'duplicates' ? 1 : items.length;
    const pageItems = items.slice((requestedPage - 1) * requestedPageSize, requestedPage * requestedPageSize);
    const body = query === 'no-metadata'
      ? { items: pageItems }
      : query === 'pages-only'
        ? { items: pageItems, page: requestedPage, pageSize: requestedPageSize, totalPages: 2 }
        : {
            items: pageItems,
            page: requestedPage,
            pageSize: requestedPageSize,
            totalCount,
            totalPages: Math.ceil(totalCount / requestedPageSize),
          };
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
  });

  await signInToEmployees(page);
  await page.locator('.employee-table tbody tr:nth-child(20)').waitFor();
  check('the first employee page displays no more than its requested 20 rows and the true total',
    await page.locator('.employee-table tbody tr').count() === 20
      && (await page.locator('.table-footer').innerText()).includes('45')
      && (await page.locator('.table-footer').innerText()).includes('3'));

  await page.locator('.table-footer').getByRole('button', { name: /التالي|Next/ }).click();
  await page.waitForFunction(() => document.querySelector('.employee-table tbody tr td')?.textContent?.trim() === 'E-21');
  check('next page requests page 2 from the backend without merging rows',
    requests.at(-1)?.searchParams.get('Page') === '2'
      && await page.locator('.employee-table tbody tr').count() === 20);

  await page.locator('.table-footer').getByRole('button', { name: /التالي|Next/ }).click();
  await page.waitForFunction(() => document.querySelector('.employee-table tbody tr td')?.textContent?.trim() === 'E-41');
  check('the last page displays the remaining rows from Backend',
    requests.at(-1)?.searchParams.get('Page') === '3'
      && await page.locator('.employee-table tbody tr').count() === 5);

  await page.locator('.employee-search-toolbar select').nth(0).selectOption('OPS');
  await page.waitForFunction(() => document.querySelector('.employee-table tbody tr td')?.textContent?.trim() === 'E-1');
  check('changing department resets pagination and preserves server page metadata',
    requests.at(-1)?.searchParams.get('Page') === '1'
      && requests.at(-1)?.searchParams.get('DepartmentCode') === 'OPS');

  await page.locator('.table-footer').getByRole('button', { name: /التالي|Next/ }).click();
  await page.waitForFunction(() => document.querySelector('.employee-table tbody tr td')?.textContent?.trim() === 'E-21');
  await page.locator('[data-testid="employee-status-code-filter"]').fill('ACTIVE');
  await page.locator('.employee-search-toolbar button[type="submit"]').click();
  await page.waitForFunction(() => document.querySelector('.employee-table tbody tr td')?.textContent?.trim() === 'E-2');
  check('submitting a documented status code while on page 2 resets the request to page 1',
    requests.at(-1)?.searchParams.get('Page') === '1'
      && requests.at(-1)?.searchParams.get('StatusCode') === 'ACTIVE');

  await page.locator('.table-footer').getByRole('button', { name: /التالي|Next/ }).click();
  await page.locator('[data-testid="employee-search-input"]').fill('Employee 42');
  await page.locator('.employee-search-toolbar button[type="submit"]').click();
  await page.waitForFunction(() => document.querySelector('.employee-table tbody tr td')?.textContent?.trim() === 'E-42');
  check('submitting search resets to page 1 and sends the current search term',
    requests.at(-1)?.searchParams.get('Page') === '1'
      && requests.at(-1)?.searchParams.get('Query') === 'Employee 42');

  await page.locator('.employee-search-toolbar select').nth(0).selectOption('');
  await page.locator('[data-testid="employee-status-code-filter"]').fill('');
  await page.waitForFunction(() => {
    const button = document.querySelector('.employee-search-toolbar button[type="button"]');
    return button instanceof HTMLButtonElement && !button.disabled;
  });
  await page.locator('.employee-search-toolbar button[type="button"]').click();
  await page.locator('[data-testid="employee-search-input"]').fill('duplicates');
  await page.locator('.employee-search-toolbar button[type="submit"]').click();
  await page.locator('.employee-table tbody tr').first().waitFor();
  check('employee search preserves every row returned even when identifiers repeat',
    await page.locator('.employee-table tbody tr').count() === 2);

  await page.locator('[data-testid="employee-search-input"]').fill('pages-only');
  await page.locator('.employee-search-toolbar button[type="submit"]').click();
  await page.locator('.dashboard-data-note').filter({ hasText: /لم تتضمن|did not include/ }).waitFor();
  check('employee search ignores undocumented totalPages when totalCount is absent',
    await page.locator('.table-footer button').count() === 0
      && await page.locator('.dashboard-data-note').filter({ hasText: /لم تتضمن|did not include/ }).count() === 1);

  await page.locator('[data-testid="employee-search-input"]').fill('no-metadata');
  await page.locator('.employee-search-toolbar button[type="submit"]').click();
  await page.locator('.employee-pagination-note, .dashboard-data-note').filter({ hasText: /لم تتضمن|did not include/ }).waitFor();
  check('missing paging metadata is explained without inventing a total or extra pages',
    await page.locator('.table-footer button').count() === 0
      && await page.locator('.dashboard-data-note').filter({ hasText: /لم تتضمن|did not include/ }).count() === 1);
  await page.close();
});

await block('employee list distinguishes empty results from Backend errors', async () => {
  const page = await newPage();
  page.currentUserResponse = { status: 200, body: employeeDetailsUser() };
  let responseMode = 'empty';
  let requests = 0;
  await page.route('**/api/employees/search**', async (route) => {
    requests += 1;
    if (responseMode === 'unavailable') {
      await route.fulfill({
        status: 503,
        contentType: 'application/problem+json',
        body: JSON.stringify({ title: 'Service unavailable' }),
      });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(responseMode === 'empty'
        ? { items: [], page: 1, pageSize: 20, totalCount: 0 }
        : { items: [employeeListItem], page: 1, pageSize: 20, totalCount: 1 }),
    });
  });

  await signInToEmployees(page);
  check('a successful empty page shows the empty state without an error',
    await page.locator('.employee-table .dashboard-empty').innerText() === 'لا توجد سجلات موظفين لعرضها.'
      && await page.locator('.form-error[role="alert"]').count() === 0);

  responseMode = 'unavailable';
  await page.locator('[data-testid="employee-search-input"]').fill('backend-unavailable');
  await page.locator('.employee-search-toolbar button[type="submit"]').click();
  await page.locator('.form-error[role="alert"]').waitFor();
  check('a 503 response is shown as an error, not as an empty employee list',
    await page.locator('.employee-table').count() === 0
      && await page.locator('.dashboard-empty').count() === 0
      && await page.locator('.form-error[role="alert"]').innerText() === 'تعذّر إكمال الطلب. حاول مجددًا لاحقًا.');

  const failedRequestCount = requests;
  responseMode = 'success';
  await page.locator('.placeholder-page button').click();
  await page.locator('.employee-table tbody tr:first-child td:first-child').waitFor();
  check('retry after a list error issues a new request and displays returned employees',
    requests === failedRequestCount + 1 && await page.locator('.employee-table tbody tr').count() === 1,
    `requests=${requests}, beforeRetry=${failedRequestCount}`);
  await page.close();
});

await block('employee documents load and retry independently from employee details', async () => {
  const page = await newPage();
  page.currentUserResponse = { status: 200, body: employeeDetailsUser() };
  let detailRequests = 0;
  let documentRequests = 0;
  let releaseFirstDocumentResponse;
  let signalFirstDocumentRequest;
  const firstDocumentRequest = new Promise((resolve) => { signalFirstDocumentRequest = resolve });

  await page.route('**/api/employees**', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (request.method() === 'GET' && (url.pathname === '/api/employees' || url.pathname === '/api/employees/search')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(url.pathname === '/api/employees/search'
          ? { items: [employeeListItem], page: 1, pageSize: 20, totalCount: 1, totalPages: 1 }
          : [employeeListItem]),
      });
      return;
    }
    if (request.method() === 'GET' && url.pathname === '/api/employees/45') {
      detailRequests += 1;
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(employeeDetailsResponse()) });
      return;
    }
    if (request.method() === 'GET' && url.pathname === '/api/employees/45/history') {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(employeeHistoryResponse()) });
      return;
    }
    if (request.method() === 'GET' && url.pathname === '/api/employees/45/documents') {
      documentRequests += 1;
      if (documentRequests === 1) {
        signalFirstDocumentRequest();
        await new Promise((resolve) => { releaseFirstDocumentResponse = resolve });
        await route.fulfill({
          status: 503,
          contentType: 'application/problem+json',
          body: JSON.stringify({ title: 'Service unavailable' }),
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([employeeDocumentResponse]),
      });
      return;
    }
    await route.fulfill({ status: 404, contentType: 'application/json', body: '{}' });
  });

  await signInToEmployees(page);
  await page.locator('.employee-table tbody button').click();
  await firstDocumentRequest;
  await page.locator('.employee-detail-hero').waitFor();
  await page.locator('.employee-documents-state[role="status"]').waitFor();
  check('verified employee details render while documents are still loading',
    await page.locator('.employee-detail-hero').innerText().then((text) => text.includes('Scoped Employee'))
      && await page.locator('.employee-documents-state').count() === 1);
  const expectedBirthDate = await page.evaluate(() =>
    new Intl.DateTimeFormat(document.documentElement.lang, { dateStyle: 'medium' }).format(new Date('1990-04-15')));
  const detailText = await page.locator('.employee-details-content').innerText();
  check('employee details render the additional fields returned by the API',
    detailText.includes('450')
      && detailText.includes(expectedBirthDate)
      && detailText.includes('Senior Analyst')
      && detailText.includes('Full time')
      && detailText.includes('STANDARD')
      && detailText.includes('Active'));

  const failedDocumentResponse = page.waitForResponse((response) =>
    new URL(response.url()).pathname === '/api/employees/45/documents' && response.status() === 503);
  releaseFirstDocumentResponse();
  await failedDocumentResponse;
  await page.locator('.employee-documents-section .form-error[role="alert"]').waitFor();
  check('document failure is not presented as an empty result',
    await page.locator('.employee-documents-empty').count() === 0);

  const detailsBeforeRetry = detailRequests;
  const documentRetryResponse = page.waitForResponse((response) =>
    new URL(response.url()).pathname === '/api/employees/45/documents' && response.status() === 200);
  await page.getByRole('button', { name: /Refresh documents|تحديث المستندات/ }).click();
  await documentRetryResponse;
  await page.locator('.employee-documents-table').waitFor();
  check('document retry requests only documents, not employee details',
    detailRequests === detailsBeforeRetry && documentRequests === 2);
  check('view-only users do not receive edit, upload, download, or archive actions',
    await page.getByRole('button', { name: /Edit personal details|تعديل البيانات الشخصية/ }).count() === 0
      && await page.getByRole('button', { name: /Edit employment details|تعديل البيانات الوظيفية/ }).count() === 0
      && await page.getByRole('button', { name: /Change employment status|تغيير الحالة الوظيفية/ }).count() === 0
      && await page.getByRole('button', { name: /Transfer employee|نقل الموظف/ }).count() === 0
      && await page.getByRole('button', { name: /Change supervisor|تغيير المشرف/ }).count() === 0
      && await page.getByRole('button', { name: /Terminate employment|إنهاء خدمة الموظف/ }).count() === 0
      && await page.getByRole('button', { name: /Upload document|رفع مستند/ }).count() === 0
      && await page.locator('.employee-documents-table .row-actions button').count() === 0);
  await page.close();
});

await block('employee scope denial prevents rendering details and requesting documents', async () => {
  const page = await newPage();
  page.currentUserResponse = {
    status: 200,
    body: employeeDetailsUser(['HR.EMPLOYEE.VIEW'], []),
  };
  let detailRequests = 0;
  let documentRequests = 0;
  await page.route('**/api/employees**', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (request.method() === 'GET' && (url.pathname === '/api/employees' || url.pathname === '/api/employees/search')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(url.pathname === '/api/employees/search'
          ? { items: [{ ...employeeListItem, employeeId: 77, departmentName: 'Finance' }], page: 1, pageSize: 20, totalCount: 1, totalPages: 1 }
          : [{ ...employeeListItem, employeeId: 77, departmentName: 'Finance' }]),
      });
    } else if (request.method() === 'GET' && url.pathname === '/api/employees/77') {
      detailRequests += 1;
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ ...employeeDetailsResponse('FIN'), employeeId: 77, fullName: 'Out of scope record' }),
      });
    } else if (request.method() === 'GET' && url.pathname === '/api/employees/77/documents') {
      documentRequests += 1;
      await route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
    } else {
      await route.fulfill({ status: 404, contentType: 'application/json', body: '{}' });
    }
  });

  await signInToEmployees(page);
  await page.locator('.employee-table tbody button').click();
  await page.locator('.employee-details-modal [role="alert"]').waitFor();
  const modalText = await page.locator('.employee-details-modal').innerText();
  check('unverified department shows the scope-denied state without rendering employee data',
    detailRequests > 0 && modalText.includes('تعذر التحقق من صلاحية الوصول')
      && !modalText.includes('Out of scope record'));
  check('documents are not requested after the frontend scope check fails', documentRequests === 0);
  await page.close();
});

await block('employee details API denial remains an error and does not request documents', async () => {
  const page = await newPage();
  page.currentUserResponse = { status: 200, body: employeeDetailsUser() };
  let detailRequests = 0;
  let documentRequests = 0;
  await page.route('**/api/employees**', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (request.method() === 'GET' && (url.pathname === '/api/employees' || url.pathname === '/api/employees/search')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(url.pathname === '/api/employees/search'
          ? { items: [employeeListItem], page: 1, pageSize: 20, totalCount: 1, totalPages: 1 }
          : [employeeListItem]),
      });
    } else if (request.method() === 'GET' && url.pathname === '/api/employees/45') {
      detailRequests += 1;
      await route.fulfill({
        status: 403,
        contentType: 'application/problem+json',
        body: JSON.stringify({ title: 'Forbidden' }),
      });
    } else if (request.method() === 'GET' && url.pathname === '/api/employees/45/documents') {
      documentRequests += 1;
      await route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
    } else {
      await route.fulfill({ status: 404, contentType: 'application/json', body: '{}' });
    }
  });

  await signInToEmployees(page);
  await page.locator('.employee-table tbody button').click();
  await page.locator('.employee-details-modal [role="alert"]').waitFor();
  check('a denied details response remains visible with an explicit retry action',
    detailRequests > 0
      && await page.locator('.employee-details-modal [role="alert"]').count() === 1
      && await page.locator('.employee-details-modal .modal-content button').count() === 1);
  check('details API denial does not fall through to a documents request', documentRequests === 0);
  await page.close();
});

await block('employee details preserve permitted actions and show a successful empty documents state', async () => {
  const page = await newPage();
  page.currentUserResponse = {
    status: 200,
    body: employeeDetailsUser(
      ['HR.EMPLOYEE.VIEW', 'HR.EMPLOYEE.EDIT', 'HR.EMPLOYEE.DOWNLOAD', 'HR.EMPLOYEE.ARCHIVE'],
      [],
    ),
  };
  let documentRequests = 0;
  let historyRequests = 0;
  let employmentUpdateBody;
  let employmentStatusUpdateBody;
  let transferRequestBody;
  let supervisorRequestBody;
  let terminationRequestBody;
  let documentUploadRequest;
  let documentVersionUploadRequest;
  await page.route('**/api/employees**', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (request.method() === 'GET' && (url.pathname === '/api/employees' || url.pathname === '/api/employees/search')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(url.pathname === '/api/employees/search'
          ? { items: [employeeListItem], page: 1, pageSize: 20, totalCount: 1, totalPages: 1 }
          : [employeeListItem]),
      });
    } else if (request.method() === 'GET' && url.pathname === '/api/employees/45') {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(employeeDetailsResponse()) });
    } else if (request.method() === 'GET' && url.pathname === '/api/employees/45/history') {
      historyRequests += 1;
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(employeeHistoryResponse()) });
    } else if (request.method() === 'GET' && url.pathname === '/api/employees/termination-reasons') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([{ reasonCode: 'RESIGNATION', reasonName: 'Resignation', isVoluntary: true }]),
      });
    } else if (request.method() === 'GET' && url.pathname === '/api/employees/45/documents') {
      documentRequests += 1;
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(documentRequests === 1 ? [employeeDocumentResponse] : []),
      });
    } else if (request.method() === 'PUT' && url.pathname === '/api/employees/45/employment') {
      employmentUpdateBody = request.postDataJSON();
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          ...employeeDetailsResponse(),
          employment: { ...employeeDetailsResponse().employment, positionCode: 'ANL2' },
        }),
      });
    } else if (request.method() === 'PUT' && url.pathname === '/api/employees/45/employment-status') {
      employmentStatusUpdateBody = request.postDataJSON();
      const updatedEmployee = {
        ...employeeDetailsResponse(),
        employment: {
          ...employeeDetailsResponse().employment,
          statusCode: 'ON_LEAVE',
          statusName: 'On leave',
        },
      };
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          employeeId: 45,
          operation: 'EmploymentStatusChanged',
          effectiveAt: '2026-12-19T10:00:00Z',
          employee: updatedEmployee,
        }),
      });
    } else if (request.method() === 'POST' && url.pathname === '/api/employees/45/transfers') {
      transferRequestBody = request.postDataJSON();
      const updatedEmployee = {
        ...employeeDetailsResponse(),
        employment: {
          ...employeeDetailsResponse().employment,
          positionCode: transferRequestBody.positionCode,
        },
      };
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          employeeId: 45,
          operation: 'EmployeeTransferred',
          effectiveAt: '2026-12-19T10:00:00Z',
          employee: updatedEmployee,
        }),
      });
    } else if (request.method() === 'PUT' && url.pathname === '/api/employees/45/supervisor') {
      supervisorRequestBody = request.postDataJSON();
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          employeeId: 45,
          operation: 'SupervisorUpdated',
          effectiveAt: '2026-12-19T10:00:00Z',
          employee: employeeDetailsResponse(),
        }),
      });
    } else if (request.method() === 'POST' && url.pathname === '/api/employees/45/termination') {
      terminationRequestBody = request.postDataJSON();
      const updatedEmployee = {
        ...employeeDetailsResponse(),
        employment: { ...employeeDetailsResponse().employment, statusName: 'Terminated' },
      };
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          employeeId: 45,
          operation: 'EmployeeTerminated',
          effectiveAt: '2026-12-19T10:00:00Z',
          employee: updatedEmployee,
        }),
      });
    } else if (request.method() === 'POST' && url.pathname === '/api/employees/45/documents') {
      documentUploadRequest = {
        contentType: request.headers()['content-type'],
        body: request.postDataBuffer()?.toString('latin1') ?? '',
      };
      await route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({
          ...employeeDocumentResponse,
          documentId: 55,
          fileId: 999,
          title: 'New contract',
          currentVersion: { ...employeeDocumentResponse.currentVersion, status: 'PENDING_SCAN' },
        }),
      });
    } else if (request.method() === 'POST' && url.pathname === '/api/employees/45/documents/44/versions') {
      documentVersionUploadRequest = {
        contentType: request.headers()['content-type'],
        body: request.postDataBuffer()?.toString('latin1') ?? '',
      };
      await route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify(employeeDocumentResponse),
      });
    } else {
      await route.fulfill({ status: 404, contentType: 'application/json', body: '{}' });
    }
  });

  await signInToEmployees(page);
  check('employee page starts in the stored Arabic RTL and light preferences',
    await page.evaluate(() => document.documentElement.dir === 'rtl'
      && document.documentElement.dataset.theme === 'light'));
  await page.locator('.workspace-header .lang-switch').click();
  await page.waitForFunction(() => document.documentElement.dir === 'ltr');
  check('employee details can switch to English LTR', await page.evaluate(() => document.documentElement.lang === 'en'));
  await page.locator('.workspace-header .workspace-theme-toggle').click();
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark');
  check('employee details can switch to the dark theme',
    await page.evaluate(() => document.documentElement.dataset.theme === 'dark'));
  await page.locator('.employee-table tbody button').click();
  await page.locator('.employee-documents-table').waitFor();
  await page.waitForFunction(() => Array.from(document.querySelectorAll('.employee-history-table'))
    .some((table) => table.textContent?.includes('Analyst')));
  check('employee details load the documented employment history endpoint',
    historyRequests === 1
      && await page.locator('.employee-history-table').count() === 2
      && await page.locator('.employee-history-table').nth(1).locator('tbody tr').count() === 1
      && await page.locator('.employee-history-table').nth(1).innerText().then((text) =>
        text.includes('Analyst') && text.includes('Initial hire')));
  await page.setViewportSize({ width: 390, height: 844 });
  const employeeModalLayout = await page.locator('.employee-details-modal').evaluate((element) => {
    const rect = element.getBoundingClientRect();
    const tableWrap = element.querySelector('.employee-documents-wrap');
    const titleColor = getComputedStyle(element.querySelector('.modal-head h2')).color;
    return {
      withinViewport: rect.left >= 0 && rect.right <= window.innerWidth && rect.top >= 0 && rect.bottom <= window.innerHeight,
      tableCanScroll: tableWrap.scrollWidth > tableWrap.clientWidth,
      titleColor,
      theme: document.documentElement.dataset.theme,
      direction: document.documentElement.dir,
    };
  });
  check('employee details remain within a mobile viewport and the document table scrolls within its container',
    employeeModalLayout.withinViewport && employeeModalLayout.tableCanScroll);
  check('employee details retain LTR and dark-theme title contrast',
    employeeModalLayout.theme === 'dark' && employeeModalLayout.direction === 'ltr'
      && employeeModalLayout.titleColor === 'rgb(232, 241, 240)');
  check('authorized personal, employment, upload, download, and archive actions remain visible',
    await page.getByRole('button', { name: /Edit personal details|تعديل البيانات الشخصية/ }).count() === 1
      && await page.getByRole('button', { name: /Edit employment details|تعديل البيانات الوظيفية/ }).count() === 1
      && await page.getByRole('button', { name: /Change employment status|تغيير الحالة الوظيفية/ }).count() === 1
      && await page.getByRole('button', { name: /Transfer employee|نقل الموظف/ }).count() === 1
      && await page.getByRole('button', { name: /Change supervisor|تغيير المشرف/ }).count() === 1
      && await page.getByRole('button', { name: /Terminate employment|إنهاء خدمة الموظف/ }).count() === 1
      && await page.getByRole('button', { name: /Upload document|رفع مستند/ }).count() === 1
      && await page.locator('.employee-documents-table').getByRole('button', { name: /Download version|تنزيل الإصدار/ }).count() === 1
      && await page.locator('.employee-documents-table').getByRole('button', { name: /Archive document|أرشفة المستند/ }).count() === 1);
  check('uploaded-at is displayed only from the current version response',
    await page.locator('.employee-documents-table tbody tr td:nth-child(4)').innerText().then((text) =>
      text.trim().length > 0 && !text.includes('Not available') && !text.includes('غير متوفر')));

  await page.getByRole('button', { name: /Edit employment details|تعديل البيانات الوظيفية/ }).click();
  const employmentForm = page.locator('form.employee-personal-form').filter({ has: page.getByRole('heading', { name: /Edit employment details|تعديل البيانات الوظيفية/ }) });
  await employmentForm.locator('input').nth(1).fill('ANL2');
  await employmentForm.locator('textarea').fill('Correcting employment details');
  const employmentResponse = page.waitForResponse((response) =>
    new URL(response.url()).pathname === '/api/employees/45/employment' && response.status() === 200);
  await employmentForm.getByRole('button', { name: /Save|حفظ/ }).click();
  await employmentResponse;
  check('employment form sends only the changed documented code and required reason',
    employmentUpdateBody?.positionCode === 'ANL2'
      && employmentUpdateBody?.reason === 'Correcting employment details'
      && !('departmentCode' in employmentUpdateBody)
      && !('employmentTypeCode' in employmentUpdateBody));
  check('successful employment update is reported in the employee details',
    await page.locator('.employee-details-content [role="status"]').innerText().then((text) =>
      text.includes('Employment details updated.'))
      && await page.locator('.employee-employment-details').first().innerText().then((text) => text.includes('ANL2')));

  await page.getByRole('button', { name: /Transfer employee|نقل الموظف/ }).click();
  const transferForm = page.locator('form.employee-personal-form')
    .filter({ has: page.getByRole('heading', { name: /Transfer employee|نقل الموظف/ }) });
  await transferForm.locator('input').nth(0).fill('FIN');
  await transferForm.locator('input').nth(1).fill('LEAD');
  await transferForm.locator('textarea').fill('Position transfer');
  await transferForm.getByRole('button', { name: /Confirm transfer|تأكيد النقل/ }).click();
  check('transfer to a department outside the current authorized scope is blocked before the API call',
    transferRequestBody === undefined
      && await transferForm.getByRole('alert').innerText().then((text) =>
        text.includes('You do not have both view and edit permissions')
          || text.includes('لا تملك صلاحية العرض والتعديل')));
  await transferForm.locator('input').nth(0).fill('OPS');
  await transferForm.locator('input').nth(1).fill('LEAD');
  await transferForm.locator('input[type="date"]').fill('2026-12-31');
  await transferForm.locator('input[type="number"]').fill('22');
  await transferForm.locator('textarea').fill('Position transfer');
  await transferForm.locator('input').nth(4).fill('TR-100');
  const transferResponse = page.waitForResponse((response) =>
    new URL(response.url()).pathname === '/api/employees/45/transfers' && response.status() === 200);
  await transferForm.getByRole('button', { name: /Confirm transfer|تأكيد النقل/ }).click();
  await transferResponse;
  check('transfer uses the documented route and only transfer contract fields',
    transferRequestBody?.departmentCode === 'OPS'
    && transferRequestBody?.positionCode === 'LEAD'
    && transferRequestBody?.effectiveDate === '2026-12-31'
    && transferRequestBody?.supervisorEmployeeId === 22
    && transferRequestBody?.reason === 'Position transfer'
    && transferRequestBody?.referenceNumber === 'TR-100'
    && Object.keys(transferRequestBody).length === 6);
  check('successful transfer displays the employee returned by Backend',
    await page.locator('.employee-employment-details').first().innerText().then((text) => text.includes('LEAD'))
    && await page.locator('.employee-details-content .auth-success').innerText().then((text) =>
      text.includes('The server confirmed the employee transfer.')));

  await page.getByRole('button', { name: /Change supervisor|تغيير المشرف/ }).click();
  const supervisorForm = page.locator('form.employee-personal-form')
    .filter({ has: page.getByRole('heading', { name: /Change supervisor|تغيير المشرف/ }) });
  await supervisorForm.locator('input[type="number"]').fill('31');
  await supervisorForm.locator('textarea').fill('Reporting line update');
  const supervisorResponse = page.waitForResponse((response) =>
    new URL(response.url()).pathname === '/api/employees/45/supervisor' && response.status() === 200);
  await supervisorForm.getByRole('button', { name: /Save|حفظ/ }).click();
  await supervisorResponse;
  check('supervisor update sends the documented employee ID and reason',
    supervisorRequestBody?.supervisorEmployeeId === 31
    && supervisorRequestBody?.reason === 'Reporting line update'
    && Object.keys(supervisorRequestBody).length === 2);
  await page.getByRole('button', { name: /Change supervisor|تغيير المشرف/ }).click();
  const clearSupervisorForm = page.locator('form.employee-personal-form')
    .filter({ has: page.getByRole('heading', { name: /Change supervisor|تغيير المشرف/ }) });
  await clearSupervisorForm.locator('input[type="checkbox"]').check();
  await clearSupervisorForm.locator('textarea').fill('Supervisor assignment ended');
  const clearSupervisorResponse = page.waitForResponse((response) =>
    new URL(response.url()).pathname === '/api/employees/45/supervisor' && response.status() === 200);
  await clearSupervisorForm.getByRole('button', { name: /Save|حفظ/ }).click();
  await clearSupervisorResponse;
  check('clearing a supervisor sends explicit null rather than an omitted or invented value',
    supervisorRequestBody?.supervisorEmployeeId === null
    && supervisorRequestBody?.reason === 'Supervisor assignment ended'
    && Object.keys(supervisorRequestBody).length === 2);

  await page.getByRole('button', { name: /Change employment status|تغيير الحالة الوظيفية/ }).click();
  const statusForm = page.locator('form.employee-personal-form')
    .filter({ has: page.getByRole('heading', { name: /Change employment status|تغيير الحالة الوظيفية/ }) });
  await statusForm.locator('select').selectOption('ON_LEAVE');
  await statusForm.locator('textarea').fill('Approved leave');
  await statusForm.locator('input').fill('LV-100');
  const statusResponse = page.waitForResponse((response) =>
    new URL(response.url()).pathname === '/api/employees/45/employment-status' && response.status() === 200);
  await statusForm.getByRole('button', { name: /Save|حفظ/ }).click();
  await statusResponse;
  check('employment status update sends only the documented status, reason, and optional reference',
    employmentStatusUpdateBody?.statusCode === 'ON_LEAVE'
      && employmentStatusUpdateBody?.reason === 'Approved leave'
      && employmentStatusUpdateBody?.referenceNumber === 'LV-100'
      && Object.keys(employmentStatusUpdateBody).length === 3);
  check('successful employment status update refreshes the displayed employee state',
    await page.locator('.employee-detail-status').innerText().then((text) => text.includes('On leave')));

  await page.getByRole('button', { name: /Terminate employment|إنهاء خدمة الموظف/ }).click();
  const terminationForm = page.locator('form.employee-personal-form')
    .filter({ has: page.getByRole('heading', { name: /Terminate employment|إنهاء خدمة الموظف/ }) });
  await terminationForm.locator('select').selectOption('RESIGNATION');
  await terminationForm.locator('input[type="date"]').fill('2026-12-31');
  await terminationForm.locator('textarea').fill('Employee resignation');
  await terminationForm.locator('input').nth(1).fill('TERM-100');
  await terminationForm.locator('input[type="checkbox"]').check();
  const terminationResponse = page.waitForResponse((response) =>
    new URL(response.url()).pathname === '/api/employees/45/termination' && response.status() === 200);
  await terminationForm.getByRole('button', { name: /Confirm termination|تأكيد إنهاء الخدمة/ }).click();
  await terminationResponse;
  check('termination uses the server-provided reason and documented fields',
    terminationRequestBody?.terminationReasonCode === 'RESIGNATION'
      && terminationRequestBody?.lastWorkingDate === '2026-12-31'
      && terminationRequestBody?.reasonDetails === 'Employee resignation'
      && terminationRequestBody?.disableAccount === true
      && terminationRequestBody?.referenceNumber === 'TERM-100');
  check('successful termination is confirmed and the returned employee is displayed',
    await page.locator('.employee-details-content .auth-success').innerText().then((text) =>
      text.includes('The server confirmed the employee termination.'))
      && await page.locator('.employee-detail-status').innerText().then((text) => text.includes('Terminated')));

  await page.getByRole('button', { name: /Upload document|رفع مستند/ }).click();
  const documentUploadForm = page.locator('form.employee-document-upload-form');
  await documentUploadForm.locator('select').selectOption('CONTRACT');
  await documentUploadForm.locator('input[type="file"]').setInputFiles({
    name: 'new-contract.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.4 test document'),
  });
  const documentUploadResponse = page.waitForResponse((response) =>
    new URL(response.url()).pathname === '/api/employees/45/documents' && response.status() === 201);
  await documentUploadForm.getByRole('button', { name: /Save|حفظ/ }).click();
  await documentUploadResponse;
  check('new document upload sends multipart form data with documented Swagger field names',
    documentUploadRequest?.contentType?.startsWith('multipart/form-data; boundary=')
      && documentUploadRequest.body.includes('name="DocumentType"')
      && documentUploadRequest.body.includes('CONTRACT')
      && documentUploadRequest.body.includes('name="file"')
      && documentUploadRequest.body.includes('new-contract.pdf'));
  check('a file pending scan is not offered for download',
    await page.locator('.employee-documents-table tbody tr').filter({ hasText: 'New contract' })
      .getByRole('button', { name: /Download version|تنزيل الإصدار/ }).count() === 0);

  await page.locator('.employee-documents-table tbody tr').first().getByRole('button', { name: /Add version|إضافة إصدار/ }).click();
  const documentVersionForm = page.locator('form.employee-document-upload-form');
  await documentVersionForm.locator('input[type="file"]').setInputFiles({
    name: 'contract-v3.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.4 test version'),
  });
  const documentVersionResponse = page.waitForResponse((response) =>
    new URL(response.url()).pathname === '/api/employees/45/documents/44/versions' && response.status() === 201);
  await documentVersionForm.getByRole('button', { name: /Save|حفظ/ }).click();
  await documentVersionResponse;
  check('document version upload targets the selected document and sends multipart form data',
    documentVersionUploadRequest?.contentType?.startsWith('multipart/form-data; boundary=')
      && documentVersionUploadRequest.body.includes('name="file"')
      && documentVersionUploadRequest.body.includes('contract-v3.pdf'));

  await page.setViewportSize({ width: 1280, height: 900 });
  await page.locator('.employee-details-modal .modal-head .icon-button').click();
  await page.locator('.employee-table tbody button').click();
  await page.locator('.employee-documents-empty').waitFor();
  check('a successful empty document response shows the empty state, not an error',
    await page.locator('.employee-documents-empty').count() === 1
      && await page.locator('.employee-documents-section .form-error').count() === 0);
  await page.close();
});

await block('employee edit conflicts refresh the employee from Backend', async () => {
  const page = await newPage();
  page.currentUserResponse = { status: 200, body: employeeDetailsUser(['HR.EMPLOYEE.VIEW', 'HR.EMPLOYEE.EDIT']) };
  let detailRequests = 0;
  let statusRequests = 0;
  await page.route('**/api/employees**', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (request.method() === 'GET' && (url.pathname === '/api/employees' || url.pathname === '/api/employees/search')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(url.pathname === '/api/employees/search'
          ? { items: [employeeListItem], page: 1, pageSize: 20, totalCount: 1 }
          : [employeeListItem]),
      });
    } else if (request.method() === 'GET' && url.pathname === '/api/employees/45') {
      detailRequests += 1;
      const currentDetails = detailRequests === 1
        ? employeeDetailsResponse()
        : {
            ...employeeDetailsResponse(),
            employment: { ...employeeDetailsResponse().employment, statusCode: 'ON_LEAVE', statusName: 'On leave' },
          };
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(currentDetails) });
    } else if (request.method() === 'GET' && url.pathname === '/api/employees/45/history') {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(employeeHistoryResponse()) });
    } else if (request.method() === 'GET' && url.pathname === '/api/employees/45/documents') {
      await route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
    } else if (request.method() === 'PUT' && url.pathname === '/api/employees/45/employment-status') {
      statusRequests += 1;
      await route.fulfill({
        status: 409,
        contentType: 'application/problem+json',
        body: JSON.stringify({ title: 'Conflict', detail: 'The employee changed before this update.' }),
      });
    } else {
      await route.fulfill({ status: 404, contentType: 'application/json', body: '{}' });
    }
  });

  await signInToEmployees(page);
  await page.locator('.employee-table tbody button').click();
  await page.locator('.employee-detail-hero').waitFor();
  await page.getByRole('button', { name: /Change employment status|تغيير الحالة الوظيفية/ }).click();
  const statusForm = page.locator('form.employee-personal-form')
    .filter({ has: page.getByRole('heading', { name: /Change employment status|تغيير الحالة الوظيفية/ }) });
  await statusForm.locator('select').selectOption('ON_LEAVE');
  await statusForm.locator('textarea').fill('Approved leave');
  const conflictResponse = page.waitForResponse((response) =>
    new URL(response.url()).pathname === '/api/employees/45/employment-status' && response.status() === 409);
  await statusForm.getByRole('button', { name: /Save|حفظ/ }).click();
  await conflictResponse;
  await page.waitForFunction(() => document.querySelector('.employee-detail-status')?.textContent?.includes('On leave'));
  const conflictAlert = await page.locator('.employee-details-content [role="alert"]').innerText();
  check('a 409 reloads current employee data, displays the conflict, and does not report success',
    detailRequests >= 2
      && statusRequests === 1
      && conflictAlert.length > 0
      && await page.locator('.employee-details-content .auth-success').count() === 0,
    `detailRequests=${detailRequests}, statusRequests=${statusRequests}, alert=${conflictAlert}`);
  await page.close();
});

await block('employee A and B details and documents never mix', async () => {
  const page = await newPage();
  page.currentUserResponse = { status: 200, body: employeeDetailsUser() };
  await page.route('**/api/employees**', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.pathname === '/api/employees/search' || url.pathname === '/api/employees') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(url.pathname === '/api/employees/search'
          ? { items: [
              { ...employeeListItem, employeeId: 45, fullName: 'Employee A' },
              { ...employeeListItem, employeeId: 46, fullName: 'Employee B' },
            ], page: 1, pageSize: 20, totalCount: 2, totalPages: 1 }
          : [
              { ...employeeListItem, employeeId: 45, fullName: 'Employee A' },
              { ...employeeListItem, employeeId: 46, fullName: 'Employee B' },
            ]),
      });
    } else if (url.pathname === '/api/employees/45') {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ...employeeDetailsResponse(), employeeId: 45, fullName: 'Employee A' }) });
    } else if (url.pathname === '/api/employees/46') {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ...employeeDetailsResponse(), employeeId: 46, fullName: 'Employee B' }) });
    } else if (url.pathname === '/api/employees/45/history') {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(employeeHistoryResponse(45)) });
    } else if (url.pathname === '/api/employees/46/history') {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(employeeHistoryResponse(46)) });
    } else if (url.pathname === '/api/employees/45/documents') {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([{ ...employeeDocumentResponse, documentId: 445, title: 'A document' }]) });
    } else if (url.pathname === '/api/employees/46/documents') {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([{ ...employeeDocumentResponse, documentId: 446, title: 'B document' }]) });
    } else {
      await route.fulfill({ status: 404, contentType: 'application/json', body: '{}' });
    }
  });

  await signInToEmployees(page);
  await page.locator('.employee-table tbody tr').nth(0).locator('button').click();
  await page.locator('.employee-detail-hero').waitFor();
  check('opening employee A shows only A details', (await page.locator('.employee-detail-hero').innerText()).includes('Employee A'));
  await page.locator('.employee-documents-table').waitFor();
  check('opening employee A shows only A documents', (await page.locator('.employee-documents-table').innerText()).includes('A document')
    && !(await page.locator('.employee-documents-table').innerText()).includes('B document'));
  await page.locator('.employee-details-modal .modal-head .icon-button').click();
  await page.locator('.employee-table tbody tr').nth(1).locator('button').click();
  await page.locator('.employee-detail-hero').waitFor();
  await page.locator('.employee-documents-table').waitFor();
  check('opening employee B replaces A details and documents',
    (await page.locator('.employee-detail-hero').innerText()).includes('Employee B')
      && (await page.locator('.employee-documents-table').innerText()).includes('B document')
      && !(await page.locator('.employee-details-modal').innerText()).includes('Employee A')
      && !(await page.locator('.employee-documents-table').innerText()).includes('A document'));
  await page.close();
});

await block('role workspaces require verified role claims and never infer identity from usernames', async () => {
  const accounts = [
    { path: '/admin', role: 'SystemAdmin', title: 'لوحة التحكم' },
    {
      path: '/hr-manager',
      role: 'HrManager',
      title: 'لوحة التحكم',
      user: {
        ...employeeViewer(),
        permissions: [...employeeViewer().permissions, 'HR.REPORTS.VIEW'],
      },
    },
    { path: '/finance-manager', role: 'FinanceManager', title: 'لوحة التحكم' },
    { path: '/project-manager', role: 'ProjectManager', title: 'لوحة التحكم' },
    { path: '/team-lead', role: 'TeamLead', title: 'لوحة التحكم' },
    { path: '/employee', role: 'Employee', title: 'لوحة التحكم' },
  ];

  const unassignedPage = await newPage();
  unassignedPage.currentUserResponse = {
    status: 200,
    body: { ...validCurrentUser(), username: 'admin', fullName: 'Unverified label' },
  };
  await mockLogin(unassignedPage, { status: 200, body: validSession() });
  const featureRequests = [];
  unassignedPage.on('request', (request) => {
    const url = new URL(request.url());
    if (url.pathname.startsWith('/api/') && !['/api/auth/me', '/api/auth/login'].includes(url.pathname)) {
      featureRequests.push(url.pathname);
    }
  });
  await unassignedPage.goto(`${BASE}/`);
  await unassignedPage.fill('#auth-user-name', 'admin');
  await unassignedPage.fill('#auth-password', 'mock-password');
  await unassignedPage.click('[data-testid="login-submit"]');
  await unassignedPage.waitForURL('**/access-denied');
  await unassignedPage.goto(`${BASE}/admin`);
  await unassignedPage.waitForSelector('#access-denied-title');
  check('an admin-like username without a SystemAdmin claim cannot open the admin preview',
    await unassignedPage.locator('#access-denied-title').count() === 1);
  await unassignedPage.goto(`${BASE}/employees`);
  await unassignedPage.waitForSelector('#access-denied-title');
  check('the same account cannot open protected employee data',
    await unassignedPage.locator('.auth-error[role="alert"]').innerText().then((text) => text.includes('لا تتضمن صلاحيات'))
      && featureRequests.length === 0);
  await unassignedPage.close();

  for (const account of accounts) {
    const page = await newPage();
    let workspaceUnreadRequests = 0;
    if (account.role === 'HrManager') {
      await page.route('**/api/notifications/unread-count', async (route) => {
        workspaceUnreadRequests += 1;
        await route.fulfill({ status: 200, contentType: 'application/json', body: '0' });
      });
    }
    let dashboardRequest;
    if (account.role === 'HrManager') {
      await page.route('**/api/hr/reports/dashboard**', async (route) => {
        dashboardRequest = {
          url: new URL(route.request().url()),
          authorization: route.request().headers().authorization,
        };
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            totalEmployees: 248,
            activeEmployees: 244,
            inactiveEmployees: 4,
            byDepartment: [{ code: 'OPS', name: 'العمليات', count: 40 }],
            byPosition: [{ code: 'ENG', name: 'مهندس', count: 36 }],
            byStatus: [{ code: 'ACTIVE', name: 'نشط', count: 244 }],
            pendingHiringRequests: 11,
            rejectedHiringRequests: 1,
            newHiresLast30Days: 3,
            terminationsLast30Days: 1,
          }),
        });
      });
    }
    page.currentUserResponse = {
      status: 200,
      body: { ...(account.user ?? validCurrentUser()), username: 'unrelated-account', roles: [account.role] },
    };
    await mockLogin(page, { status: 200, body: validSession() });
    await page.goto(`${BASE}/`);
    await page.fill('#auth-user-name', 'unrelated-account');
    await page.fill('#auth-password', 'mock-password');
    await page.click('[data-testid="login-submit"]');
    await page.waitForURL(`**${account.path}`);
    await page.goto(`${BASE}${account.path}`);
    await page.locator('.role-workspace-page h1').waitFor();
    check(`${account.path} opens only with its exact Backend role claim`,
      (await page.locator('.role-workspace-page h1').innerText()).includes(account.title)
      && await page.locator('.role-preview-disclaimer').count() === 1
      && await page.locator('.backend-feature-nav a').count() >= 2);
    if (account.role === 'HrManager') {
      await page.locator('.hr-report-metrics').waitFor({ timeout: 8000 }).catch(async () => {
        const pageText = await page.locator('body').innerText().catch(() => '(page unavailable)');
        throw new Error(`HR report metrics did not render; url=${page.url()}; request=${Boolean(dashboardRequest)}; page=${pageText.slice(0, 400)}`);
      });
      check('HR dashboard renders only fields returned by the authorized dashboard report',
        (await page.locator('.hr-report-metric').nth(0).locator('strong').innerText()) === '248'
          && (await page.locator('.hr-report-metric').nth(2).locator('strong').innerText()) === '11'
          && (await page.locator('.hr-report-metric').nth(3).locator('strong').innerText()) === '1'
          && (await page.locator('.hr-report-groups').nth(1).innerText()).includes('مهندس')
          && dashboardRequest?.url.pathname === '/api/hr/reports/dashboard'
          && dashboardRequest?.url.searchParams.has('from')
          && dashboardRequest?.url.searchParams.has('to')
          && dashboardRequest?.authorization === 'Bearer mock-e2e-access-token');
      await page.locator('.workspace-header .lang-switch').click();
      await page.waitForFunction(() => document.documentElement.dir === 'ltr');
      check('HR dashboard language switch translates controls and changes layout direction',
        (await page.locator('.hr-dashboard-heading h1').innerText()) === 'Dashboard'
          && await page.getByText('From', { exact: true }).count() === 1);
      await page.reload();
      await page.locator('.hr-report-metrics').waitFor();
      check('HR dashboard restores its saved language after reload',
        await page.evaluate(() => document.documentElement.dir === 'ltr')
          && (await page.locator('.hr-dashboard-heading h1').innerText()) === 'Dashboard'
          && (await page.locator('.hr-report-metric').nth(0).locator('strong').innerText()) === '248');
      await page.getByTestId('notification-toggle').waitFor();
      check('HR manager workspace loads notifications from the secured Backend service',
        workspaceUnreadRequests > 0);
      const hrNavigation = await page.locator('.backend-feature-nav a').evaluateAll((anchors) =>
        anchors.map((anchor) => anchor.getAttribute('href')));
      check('HR navigation hides recruitment and hiring-request routes without their permissions',
        hrNavigation.includes('/hr-manager/employees')
          && !hrNavigation.includes('/hr-manager/recruitment')
          && !hrNavigation.includes('/hr-manager/hiring-requests'));
      const hrSections = await page.locator('.workspace-nav-group .nav-label').allTextContents();
      check('HR navigation follows the Figma workforce, recruitment, experience, and analytics groups',
        ['Workforce management', 'Recruitment', 'Employee experience', 'Analytics'].every((section) => hrSections.includes(section)));
      const moduleSearch = page.getByRole('searchbox', { name: 'Search available modules' });
      await moduleSearch.fill('Employees');
      const employeeSearchResult = page.getByRole('option', { name: 'Employees', exact: true });
      check('workspace search only returns a permitted navigation module',
        await employeeSearchResult.count() === 1
          && !(await page.locator('.workspace-search-results').innerText()).includes('Hiring requests'));
      await employeeSearchResult.click();
      await page.waitForURL(`**/hr-manager/employees`);
      await page.locator('.role-action-card').waitFor();
      check('workspace search opens the selected authorized module',
        page.url().endsWith('/hr-manager/employees')
          && await page.locator('.role-action-card button').count() > 0);
      await page.setViewportSize({ width: 390, height: 844 });
      await page.getByRole('button', { name: 'Open search' }).click();
      await page.waitForFunction(() => document.activeElement?.getAttribute('type') === 'search');
      const mobileSearchLayout = await page.evaluate(() => ({
        width: document.documentElement.clientWidth,
        scrollWidth: document.documentElement.scrollWidth,
        focused: document.activeElement?.getAttribute('type') === 'search',
      }));
      check('workspace search expands accessibly on mobile without horizontal overflow',
        mobileSearchLayout.focused && mobileSearchLayout.scrollWidth <= mobileSearchLayout.width,
        JSON.stringify(mobileSearchLayout));
      await page.getByRole('button', { name: 'Close search' }).click();
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.goto(`${BASE}${account.path}/performance`);
      await page.locator('.role-development-state').waitFor();
      check('direct links to unsupported Figma pages show a disabled development state',
        (await page.locator('.role-development-state').innerText()).includes('In development')
          && await page.locator('.role-development-state button').count() === 0);
    }

    check(`${account.path} unlinked preview actions are disabled and identified`,
      await page.locator('.role-action-grid button:disabled, .nav-item-disabled:disabled').count() > 0
        && await page.locator('.role-action-status, .nav-item-disabled .nav-soon').first().innerText().then((text) =>
          text.includes('قيد التطوير') || text.toLowerCase().includes('development')));
    if (account.role === 'HrManager') {
      await page.goto(`${BASE}/employees-workspace`);
      await page.locator('.role-workspace-page h1').waitFor();
      check('the employee directory preview requires scoped HR.EMPLOYEE.VIEW',
        (await page.locator('.role-preview-disclaimer').count()) === 1);
    }
    await page.close();
  }

  const fullHrNavigationPage = await newPage();
  let internalPreviewWriteRequests = 0;
  const internalPreviewPageErrors = [];
  fullHrNavigationPage.on('pageerror', (error) => internalPreviewPageErrors.push(error.message));
  fullHrNavigationPage.on('request', (request) => {
    const url = new URL(request.url());
    if (url.pathname.startsWith('/api/')
      && url.pathname !== '/api/auth/login'
      && request.method() !== 'GET') internalPreviewWriteRequests += 1;
  });
  const fullHrNavigationPermissions = [
    'HR.EMPLOYEE.VIEW',
    'HR.REPORTS.VIEW',
    'HR.RECRUITMENT.MANAGE',
    'HR.HIRING.REVIEW',
    'HR.LEAVE.VIEW',
    'HR.ATTENDANCE.VIEW',
  ];
  fullHrNavigationPage.currentUserResponse = {
    status: 200,
    body: {
      ...validCurrentUser(),
      roles: ['HrManager'],
      permissions: fullHrNavigationPermissions,
      accessScope: {
        departments: [{
          departmentId: 2,
          departmentCode: 'OPS',
          departmentName: 'Operations',
          roles: [],
          permissions: fullHrNavigationPermissions,
        }],
        projects: [],
      },
    },
  };
  const vacancyRequests = [];
  await fullHrNavigationPage.route('**/api/vacancies**', async (route) => {
    const requestUrl = new URL(route.request().url());
    vacancyRequests.push({
      path: requestUrl.pathname,
      authorization: route.request().headers().authorization,
    });
    const vacancy = {
      id: 52,
      jobTitle: 'Engineer',
      vacancyCount: 2,
      departmentName: 'Operations',
      employmentTypeName: 'Full time',
      jobDescription: 'Engineering role',
      requiredQualifications: 'Relevant experience',
    };
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(requestUrl.pathname === '/api/vacancies/52'
        ? vacancy
        : { items: [vacancy], page: 1, pageSize: 20, totalCount: 1, totalPages: 1 }),
    });
  });
  await fullHrNavigationPage.route('**/api/hr/reports/dashboard**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        totalEmployees: 1,
        activeEmployees: 1,
        inactiveEmployees: 0,
        byDepartment: [],
        byPosition: [],
        byStatus: [],
        pendingHiringRequests: 0,
        rejectedHiringRequests: 0,
        newHiresLast30Days: 0,
        terminationsLast30Days: 0,
      }),
    });
  });
  await mockLogin(fullHrNavigationPage, { status: 200, body: validSession() });
  await fullHrNavigationPage.goto(`${BASE}/`);
  await fullHrNavigationPage.fill('#auth-user-name', 'full-hr-navigation');
  await fullHrNavigationPage.fill('#auth-password', 'mock-password');
  await fullHrNavigationPage.click('[data-testid="login-submit"]');
  await fullHrNavigationPage.waitForURL('**/hr-manager');
  await fullHrNavigationPage.locator('.hr-dashboard-page').waitFor();
  await fullHrNavigationPage.setViewportSize({ width: 1280, height: 560 });
  const navScrollArea = fullHrNavigationPage.locator('.backend-feature-nav-links');
  const navDimensions = await navScrollArea.evaluate((element) => ({
    clientHeight: element.clientHeight,
    scrollHeight: element.scrollHeight,
    overflowY: getComputedStyle(element).overflowY,
  }));
  await navScrollArea.hover();
  await fullHrNavigationPage.mouse.wheel(0, 3000);
  await fullHrNavigationPage.waitForFunction(() => {
    const element = document.querySelector('.backend-feature-nav-links');
    return element && element.scrollTop > 0;
  });
  await fullHrNavigationPage.mouse.wheel(0, 3000);
  const lastNavItemVisible = await navScrollArea.evaluate((element) => {
    const links = element.querySelectorAll('.backend-feature-nav-link');
    const lastLink = links[links.length - 1];
    return Boolean(lastLink)
      && lastLink.getBoundingClientRect().bottom <= element.getBoundingClientRect().bottom + 1
      && element.scrollTop + element.clientHeight >= element.scrollHeight - 1;
  });
  const sidebarAnchors = await fullHrNavigationPage.evaluate(() => {
    window.scrollTo(0, document.documentElement.scrollHeight);
    const sidebar = document.querySelector('.workspace-sidebar');
    const header = document.querySelector('.workspace-header');
    const dashboard = document.querySelector('.sidebar-dashboard-link');
    const brand = document.querySelector('.workspace-sidebar .brand-lockup');
    const guide = document.querySelector('.workspace-settings');
    return {
      sidebarTop: sidebar.getBoundingClientRect().top,
      headerTop: header.getBoundingClientRect().top,
      dashboardTop: dashboard.getBoundingClientRect().top,
      brandTop: brand.getBoundingClientRect().top,
      guideBottom: guide.getBoundingClientRect().bottom,
      viewportHeight: window.innerHeight,
    };
  });
  check('HR sidebar scrolls its full navigation area without clipping the last module',
    navDimensions.overflowY === 'auto'
      && navDimensions.scrollHeight > navDimensions.clientHeight
      && lastNavItemVisible,
    JSON.stringify({ navDimensions, lastNavItemVisible }));
  check('sidebar brand, dashboard, guide, and sticky topbar stay within the viewport while scrolling',
    sidebarAnchors.sidebarTop === 0
      && sidebarAnchors.headerTop === 0
      && sidebarAnchors.dashboardTop >= 0
      && sidebarAnchors.brandTop >= 0
      && sidebarAnchors.guideBottom <= sidebarAnchors.viewportHeight);
  await navScrollArea.locator('.workspace-nav-group:last-child .backend-feature-nav-link').click();
  await fullHrNavigationPage.waitForURL('**/hr-manager/reports');
  await fullHrNavigationPage.locator('.workspace-nav-group:last-child .active').waitFor();
  const selectedNavigation = {
    url: fullHrNavigationPage.url(),
    sidebarCount: await fullHrNavigationPage.locator('.workspace-sidebar').count(),
    activeLastGroupCount: await fullHrNavigationPage.locator('.workspace-nav-group:last-child .active').count(),
    activeLinks: await fullHrNavigationPage.locator('.backend-feature-nav-link.active').allTextContents(),
  };
  check('choosing the last reachable sidebar module opens its route and keeps the sidebar mounted',
    selectedNavigation.url.endsWith('/hr-manager/reports')
      && selectedNavigation.sidebarCount === 1
      && selectedNavigation.activeLastGroupCount === 1,
    JSON.stringify(selectedNavigation));
  await fullHrNavigationPage.getByRole('link', { name: /الشواغر|Vacancies/ }).click();
  await fullHrNavigationPage.waitForURL('**/hr-manager/jobs');
  await fullHrNavigationPage.getByText('Engineer', { exact: true }).waitFor();
  check('HR vacancy list uses the documented public read while preserving its sidebar',
    fullHrNavigationPage.url().endsWith('/hr-manager/jobs')
      && await fullHrNavigationPage.locator('.workspace-sidebar').count() === 1
      && vacancyRequests.some((request) => request.path === '/api/vacancies' && !request.authorization));
  await fullHrNavigationPage.locator('.projects-table-card tbody button').click();
  await fullHrNavigationPage.waitForURL('**/hr-manager/jobs/52');
  await fullHrNavigationPage.getByText('Engineering role', { exact: true }).waitFor();
  await fullHrNavigationPage.reload();
  await fullHrNavigationPage.getByText('Engineering role', { exact: true }).waitFor();
  await fullHrNavigationPage.locator('.back-link').click();
  await fullHrNavigationPage.waitForURL('**/hr-manager/jobs');
  check('vacancy details, direct reload, and return stay in the authenticated HR workspace',
    fullHrNavigationPage.url().endsWith('/hr-manager/jobs')
      && await fullHrNavigationPage.locator('.workspace-sidebar').count() === 1
      && vacancyRequests.some((request) => request.path === '/api/vacancies/52' && !request.authorization));
  await fullHrNavigationPage.getByRole('link', { name: /دليل المكونات/ }).click();
  await fullHrNavigationPage.waitForURL('**/hr-manager/system');
  await fullHrNavigationPage.getByRole('heading', { name: 'دليل المكونات', level: 1 }).waitFor();
  await fullHrNavigationPage.getByRole('button', { name: 'حالة التحميل' }).click();
  const loadingPreview = await fullHrNavigationPage.getByRole('status').innerText();
  await fullHrNavigationPage.getByRole('button', { name: 'حالة فارغة' }).click();
  const emptyPreview = await fullHrNavigationPage.getByRole('status').innerText();
  await fullHrNavigationPage.getByRole('button', { name: 'حالة خطأ' }).click();
  const errorPreview = await fullHrNavigationPage.getByRole('alert').innerText();
  await fullHrNavigationPage.getByRole('button', { name: 'مثال نجاح' }).click();
  const successPreview = await fullHrNavigationPage.getByRole('status').innerText();
  check('Figma internal design guide previews states without claiming data changes or sending writes',
    loadingPreview.includes('لا يوجد طلب جارٍ')
      && emptyPreview.includes('لم يتم تحميل سجلات')
      && errorPreview.includes('لم يفشل أي طلب')
      && successPreview.includes('لم تُرسل أو تُحفظ أي بيانات')
      && internalPreviewWriteRequests === 0
      && internalPreviewPageErrors.length === 0);
  await fullHrNavigationPage.setViewportSize({ width: 390, height: 560 });
  await fullHrNavigationPage.locator('.mobile-menu').click();
  await fullHrNavigationPage.locator('.workspace-sidebar.sidebar-open').waitFor();
  await navScrollArea.locator('.workspace-nav-group:last-child .backend-feature-nav-link').scrollIntoViewIfNeeded();
  const mobileSidebarAnchors = await fullHrNavigationPage.evaluate(() => {
    const sidebar = document.querySelector('.workspace-sidebar');
    const nav = document.querySelector('.backend-feature-nav-links');
    const brand = document.querySelector('.workspace-sidebar .brand-lockup');
    const dashboard = document.querySelector('.sidebar-dashboard-link');
    const guide = document.querySelector('.workspace-settings');
    return {
      scrollTop: nav.scrollTop,
      sidebarTop: sidebar.getBoundingClientRect().top,
      brandTop: brand.getBoundingClientRect().top,
      dashboardTop: dashboard.getBoundingClientRect().top,
      guideBottom: guide.getBoundingClientRect().bottom,
      viewportHeight: window.innerHeight,
    };
  });
  check('mobile sidebar scrolls independently while keeping its logo, dashboard, and guide visible',
    mobileSidebarAnchors.scrollTop > 0
      && mobileSidebarAnchors.sidebarTop >= 0
      && mobileSidebarAnchors.brandTop >= 0
      && mobileSidebarAnchors.dashboardTop >= 0
      && mobileSidebarAnchors.guideBottom <= mobileSidebarAnchors.viewportHeight,
    JSON.stringify(mobileSidebarAnchors));
  await fullHrNavigationPage.close();

  const restrictedHrPage = await newPage();
  restrictedHrPage.currentUserResponse = {
    status: 200,
    body: { ...employeeViewer(), roles: ['HrManager'] },
  };
  let unauthorizedDashboardRequests = 0;
  await restrictedHrPage.route('**/api/hr/reports/dashboard**', async (route) => {
    unauthorizedDashboardRequests += 1;
    await route.fulfill({ status: 403, contentType: 'application/problem+json', body: JSON.stringify({ title: 'Forbidden' }) });
  });
  await mockLogin(restrictedHrPage, { status: 200, body: validSession() });
  await restrictedHrPage.goto(`${BASE}/`);
  await restrictedHrPage.fill('#auth-user-name', 'restricted-hr');
  await restrictedHrPage.fill('#auth-password', 'mock-password');
  await restrictedHrPage.click('[data-testid="login-submit"]');
  await restrictedHrPage.waitForURL('**/hr-manager');
  await restrictedHrPage.locator('.hr-dashboard-page').waitFor();
  await restrictedHrPage.locator('.hr-dashboard-page .dashboard-data-note').waitFor();
  await restrictedHrPage.setViewportSize({ width: 1280, height: 620 });
  await restrictedHrPage.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  const shellLayout = await restrictedHrPage.evaluate(() => ({
    headerPosition: getComputedStyle(document.querySelector('.workspace-header')).position,
    sidebarPosition: getComputedStyle(document.querySelector('.workspace-sidebar')).position,
    brandVisible: document.querySelector('.brand-lockup').getBoundingClientRect().top >= 0,
    dashboardVisible: document.querySelector('.sidebar-dashboard-link').getBoundingClientRect().top >= 0,
  }));
  check('HR dashboard with limited permissions sends no report request and keeps shell anchors fixed',
    unauthorizedDashboardRequests === 0
      && shellLayout.headerPosition === 'sticky'
      && shellLayout.sidebarPosition === 'fixed'
      && shellLayout.brandVisible
      && shellLayout.dashboardVisible);
  await restrictedHrPage.close();

  const employeeWorkspacePage = await newPage();
  employeeWorkspacePage.currentUserResponse = { status: 200, body: employeeViewer() };
  await employeeWorkspacePage.route('**/api/employees/search**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ items: [], page: 1, pageSize: 20, totalCount: 0 }),
    });
  });
  await mockLogin(employeeWorkspacePage, { status: 200, body: validSession() });
  await employeeWorkspacePage.goto(`${BASE}/`);
  await employeeWorkspacePage.fill('#auth-user-name', 'scoped-viewer');
  await employeeWorkspacePage.fill('#auth-password', 'mock-password');
  await employeeWorkspacePage.click('[data-testid="login-submit"]');
  await employeeWorkspacePage.waitForURL('**/employees');
  await employeeWorkspacePage.goto(`${BASE}/employees-workspace`);
  await employeeWorkspacePage.locator('.role-workspace-page').waitFor();
  check('employees workspace alias is granted by scoped employee-view permission without a role claim',
    await employeeWorkspacePage.locator('.role-workspace-page h1').count() === 1);
  await employeeWorkspacePage.close();

  const employeeRoleOnlyPage = await newPage();
  employeeRoleOnlyPage.currentUserResponse = {
    status: 200,
    body: { ...validCurrentUser(), roles: ['Employee'] },
  };
  await mockLogin(employeeRoleOnlyPage, { status: 200, body: validSession() });
  await employeeRoleOnlyPage.goto(`${BASE}/`);
  await employeeRoleOnlyPage.fill('#auth-user-name', 'employee-role');
  await employeeRoleOnlyPage.fill('#auth-password', 'mock-password');
  await employeeRoleOnlyPage.click('[data-testid="login-submit"]');
  await employeeRoleOnlyPage.waitForURL('**/employee');
  await employeeRoleOnlyPage.goto(`${BASE}/employees-workspace`);
  await employeeRoleOnlyPage.waitForFunction(() => window.location.pathname === '/employee');
  await employeeRoleOnlyPage.goto(`${BASE}/employees`);
  await employeeRoleOnlyPage.locator('.auth-error[role="alert"]').waitFor();
  check('Employee identity role alone cannot open the employees workspace or employee directory',
    new URL(employeeRoleOnlyPage.url()).pathname === '/employees'
      && await employeeRoleOnlyPage.locator('.auth-error[role="alert"]').innerText().then((text) =>
        text.includes('لا تتضمن صلاحيات')));
  await employeeRoleOnlyPage.close();
});

await block('nested role preview routes remain navigable with a verified role claim', async () => {
  const page = await newPage();
  page.currentUserResponse = {
    status: 200,
    body: {
      ...validCurrentUser(),
      username: 'unrelated-account',
      fullName: 'Preview account',
      roles: ['SystemAdmin'],
      permissions: [],
      accessScope: { departments: [], projects: [] },
    },
  };
  await mockLogin(page, { status: 200, body: validSession() });
  await page.goto(`${BASE}/admin/permissions`);
  await page.waitForSelector('.auth-form');
  await page.fill('#auth-user-name', 'unrelated-account');
  await page.fill('#auth-password', 'mock-password');
  await page.click('[data-testid="login-submit"]');
  await page.waitForURL('**/admin');
  await page.goto(`${BASE}/admin/permissions`);
  await page.locator('.role-workspace-page').waitFor();
  check('admin nested permissions page opens only as an explicit preview',
    (await page.locator('.role-workspace-page h1').innerText()).includes('الصلاحيات'));
  check('admin preview action is explicitly disabled without a Backend contract',
    await page.locator('.role-action-grid button:disabled').count() === 1
      && await page.locator('.role-action-status').innerText().then((text) => text.includes('قيد التطوير')));
  await page.locator('.role-workspace-page .back-link').click();
  await page.waitForURL('**/admin');
  await page.waitForFunction(() => document.querySelector('.role-workspace-page h1')?.textContent?.includes('لوحة التحكم'));
  const dashboardTitle = await page.locator('.role-workspace-page h1').innerText();
  check('a direct nested preview link returns to its workspace dashboard',
    dashboardTitle.includes('لوحة التحكم'), `title=${dashboardTitle}, path=${new URL(page.url()).pathname}`);
  await page.close();
});

await block('hiring-request actions show blocked status without enabling writes', async () => {
  const page = await newPage();
  page.currentUserResponse = {
    status: 200,
    body: {
      ...validCurrentUser(),
      employeeId: 31,
      permissions: ['HR.HIRING.REVIEW'],
      accessScope: {
        departments: [{
          departmentId: 2,
          departmentCode: 'OPS',
          departmentName: 'Operations',
          roles: [],
          permissions: ['HR.HIRING.REVIEW'],
        }],
        projects: [],
      },
    },
  };
  let writeRequests = 0;
  page.on('request', (request) => {
    if (new URL(request.url()).pathname.startsWith('/api/hiring-requests')
      && request.method() !== 'GET') writeRequests += 1;
  });
  await page.route('**/api/hiring-requests**', async (route) => {
    if (route.request().method() === 'GET' && new URL(route.request().url()).pathname === '/api/hiring-requests') {
      await route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
      return;
    }
    await route.fulfill({ status: 404, contentType: 'application/json', body: '{}' });
  });
  await mockLogin(page, { status: 200, body: validSession() });
  await page.goto(`${BASE}/`);
  await page.fill('#auth-user-name', 'mock-user');
  await page.fill('#auth-password', 'mock-password');
  await page.click('[data-testid="login-submit"]');
  await page.waitForURL('**/hiring-requests');
  await page.locator('.hiring-workflow-statuses').waitFor();
  check('approval and employee creation blockers are identified in the interface',
    await page.locator('.hiring-workflow-statuses .workflow-status-card').count() === 2
      && await page.locator('.hiring-workflow-statuses .workflow-status-badge').allTextContents()
        .then((labels) => labels.length === 2 && labels.every((label) => label.includes('محجوب'))));
  check('blocked hiring controls do not expose buttons or send write requests',
    await page.locator('.hiring-workflow-statuses button').count() === 0 && writeRequests === 0);
  await page.close();
});

await block('requisition creation uses only trusted references and retains failed form input', async () => {
  const page = await newPage();
  page.currentUserResponse = { status: 200, body: recruitmentManager() };
  let createRequests = 0;
  let createBody;
  let blockedWorkflowRequests = 0;
  page.on('request', (request) => {
    const path = new URL(request.url()).pathname;
    if (path === '/api/job-requisitions/55/applications'
      || path.startsWith('/api/recruitment/applications/')
      || path.startsWith('/api/recruitment/offers')) blockedWorkflowRequests += 1;
  });
  page.route('**/api/job-requisitions**', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (request.method() === 'GET' && url.pathname === '/api/job-requisitions') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ items: [], page: 1, pageSize: 20, totalCount: 0, totalPages: 0 }),
      });
      return;
    }
    if (request.method() === 'GET' && url.pathname === '/api/job-requisitions/55') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          id: 55,
          departmentId: 2,
          jobTitle: 'Backend Engineer',
          vacancyCount: 2,
          requestedByEmployeeId: 31,
          requisitionStatus: 'Draft',
        }),
      });
      return;
    }
    if (request.method() === 'POST' && url.pathname === '/api/job-requisitions') {
      createRequests += 1;
      createBody = JSON.parse(request.postData() || '{}');
      if (createRequests === 1) {
        await route.fulfill({
          status: 409,
          contentType: 'application/problem+json',
          body: JSON.stringify({ title: 'Conflict', detail: 'Request conflict' }),
        });
        return;
      }
      await new Promise((resolve) => setTimeout(resolve, 200));
      await route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({
          id: 55,
          departmentId: 2,
          jobTitle: createBody.jobTitle,
          vacancyCount: createBody.vacancyCount,
          requestedByEmployeeId: 31,
          requisitionStatus: 'Draft',
        }),
      });
      return;
    }
    await route.fulfill({ status: 404, contentType: 'application/json', body: '{}' });
  });
  await mockLogin(page, { status: 200, body: validSession() });
  await page.goto(`${BASE}/`);
  await page.fill('#auth-user-name', 'mock-user');
  await page.fill('#auth-password', 'mock-password');
  await page.click('[data-testid="login-submit"]');
  await page.waitForURL('**/recruitment');
  await page.getByRole('button', { name: 'طلب توظيف جديد' }).click();
  await page.locator('.modal input[type="text"]').fill('Backend Engineer');
  await page.locator('.modal input[type="number"]').fill('2');
  await page.locator('.modal select').selectOption('2');
  check('unverified position, title, employment-type, and evaluation IDs are not editable',
    await page.locator('.modal input[type="number"]').count() === 1);
  const submitButton = page.locator('.modal button[type="submit"]');
  const failedResponse = page.waitForResponse((response) =>
    response.request().method() === 'POST' && new URL(response.url()).pathname === '/api/job-requisitions' && response.status() === 409);
  await submitButton.click();
  await failedResponse;
  check('a failed create preserves the entered title and vacancy count',
    await page.locator('.modal input[type="text"]').inputValue() === 'Backend Engineer'
      && await page.locator('.modal input[type="number"]').inputValue() === '2');
  const successfulResponse = page.waitForResponse((response) =>
    response.request().method() === 'POST' && new URL(response.url()).pathname === '/api/job-requisitions' && response.status() === 201);
  await submitButton.click();
  await page.waitForTimeout(20);
  check('submit is disabled while Backend is processing the request', await submitButton.isDisabled());
  await page.locator('.modal form').dispatchEvent('submit');
  await successfulResponse;
  await page.waitForURL('**/recruitment/55');
  await page.locator('.dashboard-data-note').filter({ hasText: 'لا يحدد Swagger قيم حالة' }).waitFor();
  await page.locator('.recruitment-workflow-availability').waitFor();
  check('create sends only the documented title, vacancy count, and scoped department ID',
    JSON.stringify(createBody) === JSON.stringify({ jobTitle: 'Backend Engineer', vacancyCount: 2, departmentId: 2 })
      && createRequests === 2);
  check('applications, interviews, and offers are visibly blocked without active placeholder actions',
    await page.locator('.recruitment-workflow-availability .workflow-status-card').count() === 3
      && await page.locator('.recruitment-workflow-availability .workflow-status-badge').count() === 3
      && await page.locator('.recruitment-workflow-availability button').count() === 0);
  check('blocked recruitment workflows make no candidate, interview, or offer API requests', blockedWorkflowRequests === 0);
  check('editing and submission stay hidden when Swagger does not define the draft status value',
    await page.locator('.row-actions button').count() === 0
      && (await page.locator('.dashboard-data-note').allTextContents()).some((text) => text.includes('لا يحدد Swagger قيم حالة')));
  await page.close();
});

await block('current-user 401 clears the session and prevents protected access', async () => {
  const page = await newPage();
  page.currentUserResponse = { status: 401, body: {} };
  await mockLogin(page, { status: 200, body: validSession() });
  await page.goto(`${BASE}/`);
  await page.fill('#auth-user-name', 'mock-user');
  await page.fill('#auth-password', 'mock-password');
  await page.click('[data-testid="login-submit"]');
  await page.waitForSelector('.auth-form');
  check('current-user 401 clears the unverified session',
    await page.evaluate(() => sessionStorage.getItem('iomsto-auth-session') === null));
  check('current-user 401 returns to sign in with an expiry message',
    (await page.locator('.auth-error').innerText()).includes('انتهت صلاحية الجلسة'));
  await page.close();
});

await block('current-user network failure keeps protected pages closed and can be retried', async () => {
  const page = await newPage();
  let currentUserCalls = 0;
  page.currentUserResponse = () => {
    currentUserCalls += 1;
    return currentUserCalls === 1
      ? { abort: true }
      : { status: 200, body: validCurrentUser() };
  };
  await mockLogin(page, { status: 200, body: validSession() });
  await page.goto(`${BASE}/`);
  await page.fill('#auth-user-name', 'mock-user');
  await page.fill('#auth-password', 'mock-password');
  await page.click('[data-testid="login-submit"]');
  await page.waitForSelector('[data-testid="retry-user-verification"]');
  check('network failure shows a retry state without rendering protected content',
    (await page.locator('.auth-error[role="alert"]').count()) === 1
      && await page.locator('.dashboard-page,.projects-table,.nav-stack').count() === 0
      && await page.evaluate(() => sessionStorage.getItem('iomsto-auth-session') !== null));
  await page.click('[data-testid="retry-user-verification"]');
  await page.waitForURL('**/access-denied');
  check('retry verifies the current user before allowing the authenticated state', currentUserCalls === 2);
  await page.close();
});

await block('current-user password requirement gates the rest of the system', async () => {
  const page = await newPage();
  page.currentUserResponse = { status: 200, body: validCurrentUser(true) };
  await mockLogin(page, { status: 200, body: validSession() });
  await page.goto(`${BASE}/`);
  await page.fill('#auth-user-name', 'mock-user');
  await page.fill('#auth-password', 'mock-password');
  await page.click('[data-testid="login-submit"]');
  await page.waitForURL('**/change-password');
  await page.waitForSelector('#auth-current-password');
  check('mustChangePassword from /me routes to password change', await page.locator('#auth-current-password').count() === 1);
  check('protected content remains unavailable until the requirement is handled',
    await page.locator('.dashboard-page,.projects-table,.nav-stack').count() === 0);
  await page.close();
});

await block('mandatory password change gates internal routes until accepted', async () => {
  const page = await newPage();
  let changeRequest;
  await page.route('**/api/auth/login', (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify(validSession(true)),
  }));
  await page.route('**/api/auth/change-password', async (route) => {
    changeRequest = {
      body: JSON.parse(route.request().postData() || '{}'),
      authorization: route.request().headers().authorization,
    };
    await route.fulfill({ status: 204 });
  });
  await page.goto(`${BASE}/projects/atlas`);
  await page.fill('#auth-user-name', 'mock-user');
  await page.fill('#auth-password', 'mock-current-password');
  await page.click('[data-testid="login-submit"]');
  await page.waitForURL('**/change-password');
  await page.waitForSelector('#auth-current-password');
  check('mustChangePassword routes to the required change form', await page.locator('#auth-current-password').count() === 1);
  check('internal content remains unavailable during the required change', await page.locator('.dashboard-page,.projects-table,.nav-stack').count() === 0);
  await page.fill('#auth-current-password', 'mock-current-password');
  await page.fill('#auth-new-password', 'mock-new-password-12');
  await page.fill('#auth-password-confirmation', 'mock-new-password-12');
  await page.click('[data-testid="change-password-submit"]');
  await page.waitForSelector('[data-testid="finish-password-change"]');
  check('change request uses documented body and bearer token',
    JSON.stringify(changeRequest?.body) === JSON.stringify({ currentPassword: 'mock-current-password', newPassword: 'mock-new-password-12' })
      && changeRequest?.authorization === 'Bearer mock-e2e-access-token');
  check('204 shows explicit unverified-session notice and keeps internal routes blocked',
    await page.locator('.auth-error[role="note"]').count() === 1
      && await page.evaluate(() => JSON.parse(sessionStorage.getItem('iomsto-auth-session') || 'null')?.mustChangePassword === true));
  await page.goto(`${BASE}/projects/atlas`);
  await page.waitForURL('**/change-password');
  check('a fresh navigation remains gated while the stored requirement is true',
    new URL(page.url()).pathname === '/change-password'
      && await page.locator('.dashboard-page,.projects-table,.nav-stack').count() === 0);
  await page.locator('.auth-form .button-ghost').click();
  await page.waitForURL('**/');
  await page.waitForSelector('.auth-form');
  check('ending the session is local and returns to sign in', await page.evaluate(() => sessionStorage.getItem('iomsto-auth-session') === null));
  await page.close();
});

await block('mandatory password change validates fields and reports API rejection', async () => {
  const page = await newPage();
  await page.route('**/api/auth/login', (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify(validSession(true)),
  }));
  await page.route('**/api/auth/change-password', (route) => route.fulfill({ status: 400, contentType: 'application/json', body: '{}' }));
  await page.goto(`${BASE}/`);
  await page.fill('#auth-user-name', 'mock-user');
  await page.fill('#auth-password', 'mock-current-password');
  await page.click('[data-testid="login-submit"]');
  await page.waitForURL('**/change-password');
  await page.fill('#auth-current-password', 'mock-current-password');
  await page.fill('#auth-new-password', 'short');
  await page.fill('#auth-password-confirmation', 'short');
  await page.click('[data-testid="change-password-submit"]');
  check('new password shorter than the documented minimum is rejected without a request',
    (await page.locator('.auth-error').innerText()).includes('١٢ و٢٥٦') && (await page.locator('[data-testid="change-password-submit"]').isEnabled()));
  await page.fill('#auth-new-password', 'mock-new-password-12');
  await page.fill('#auth-password-confirmation', 'mock-new-password-12');
  await page.click('[data-testid="change-password-submit"]');
  await page.waitForSelector('.auth-error');
  check('HTTP 400 is shown as password validation failure and session stays gated',
    (await page.locator('.auth-error').innerText()).includes('رفض الخادم تغيير كلمة المرور')
      && new URL(page.url()).pathname === '/change-password');
  await page.close();
});

await block('password-change 401 expires the session but 403 does not', async () => {
  for (const status of [401, 403]) {
    const page = await newPage();
    await page.route('**/api/auth/login', (route) => route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(validSession(true)),
    }));
    await page.route('**/api/auth/change-password', (route) => route.fulfill({ status, contentType: 'application/json', body: '{}' }));
    await page.goto(`${BASE}/`);
    await page.fill('#auth-user-name', 'mock-user');
    await page.fill('#auth-password', 'mock-current-password');
    await page.click('[data-testid="login-submit"]');
    await page.waitForURL('**/change-password');
    await page.fill('#auth-current-password', 'mock-current-password');
    await page.fill('#auth-new-password', 'mock-new-password-12');
    await page.fill('#auth-password-confirmation', 'mock-new-password-12');
    await page.click('[data-testid="change-password-submit"]');
    if (status === 401) {
      await page.waitForURL('**/');
      check('change-password 401 clears the expired local session and explains re-login',
        await page.evaluate(() => sessionStorage.getItem('iomsto-auth-session') === null)
          && (await page.locator('.auth-error').innerText()).includes('انتهت صلاحية الجلسة'));
    } else {
      await page.waitForSelector('.auth-error');
      check('change-password 403 retains the session and stays on the required-password page',
        new URL(page.url()).pathname === '/change-password'
          && await page.evaluate(() => sessionStorage.getItem('iomsto-auth-session') !== null)
          && (await page.locator('.auth-error').innerText()).includes('لا تسمح صلاحية الجلسة'));
    }
    await page.close();
  }
});

await block('invalid credentials and server response failures', async () => {
  const cases = [
    { status: 401, body: { message: 'private backend detail' }, message: 'اسم المستخدم أو كلمة المرور غير صحيحة.' },
    { status: 400, body: { message: 'private backend detail' }, message: 'رفض الخادم طلب تسجيل الدخول.' },
    { status: 503, body: { message: 'private backend detail' }, message: 'خدمة تسجيل الدخول غير متاحة حاليًا من الخادم' },
    { status: 200, body: { tokenType: 'Bearer', expiresAt: validSession().expiresAt }, message: 'تعذّر التحقق من استجابة تسجيل الدخول. حاول مجددًا.' },
  ];

  for (const item of cases) {
    const page = await newPage();
    await mockLogin(page, item);
    await page.goto(`${BASE}/login`);
    await page.fill('#auth-user-name', 'mock-user');
    await page.fill('#auth-password', 'mock-password');
    await page.click('[data-testid="login-submit"]');
    await page.waitForSelector('.auth-error');
    check(`HTTP ${item.status} shows a safe message`, (await page.locator('.auth-error').innerText()).includes(item.message));
    check(`HTTP ${item.status} does not create a session`, await page.evaluate(() => sessionStorage.getItem('iomsto-auth-session') === null));
    await page.close();
  }
});

await block('network interruption is explained safely', async () => {
  const page = await newPage();
  await page.route('**/api/auth/login', (route) => route.abort('failed'));
  await page.goto(`${BASE}/login`);
  await page.fill('#auth-user-name', 'mock-user');
  await page.fill('#auth-password', 'mock-password');
  await page.click('[data-testid="login-submit"]');
  await page.waitForSelector('.auth-error');
  check('network failure has a user-friendly message', (await page.locator('.auth-error').innerText()).includes('تعذّر الاتصال بخدمة تسجيل الدخول'));
  check('network failure does not create a session', await page.evaluate(() => sessionStorage.getItem('iomsto-auth-session') === null));
  await page.close();
});

await block('duplicate submission is prevented', async () => {
  const page = await newPage();
  const requestCount = await mockLogin(page, { status: 200, body: validSession() }, 250);
  await page.goto(`${BASE}/login`);
  await page.fill('#auth-user-name', 'mock-user');
  await page.fill('#auth-password', 'mock-password');
  await page.click('[data-testid="login-submit"]');
  check('submit button disables during the request', await page.locator('[data-testid="login-submit"]').isDisabled());
  await page.locator('.auth-form').dispatchEvent('submit');
  await page.waitForURL('**/access-denied');
  check('rapid clicks produce a single login request', requestCount() === 1, `requests=${requestCount()}`);
  await page.close();
});

await block('expired session returns to sign-in', async () => {
  const page = await newPage();
  await page.route('**/api/auth/login', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
      accessToken: 'mock-expiring-token',
      tokenType: 'Bearer',
      expiresAt: new Date(Date.now() + 1000).toISOString(),
      mustChangePassword: false,
      }),
    });
  });
  await page.goto(`${BASE}/`);
  await page.fill('#auth-user-name', 'mock-user');
  await page.fill('#auth-password', 'mock-password');
  await page.click('[data-testid="login-submit"]');
  await page.waitForURL('**/');
  await page.waitForFunction(() => document.querySelector('.auth-error')?.textContent.includes('انتهت صلاحية الجلسة'), { timeout: 5000 });
  check('expired token returns to the root sign-in page and is removed', new URL(page.url()).pathname === '/' && await page.evaluate(() => sessionStorage.getItem('iomsto-auth-session') === null));
  check('expired session is explained without backend details', (await page.locator('.auth-error').innerText()).includes('انتهت صلاحية الجلسة'));
  await page.close();
});

await block('language, theme, and small viewport on sign-in', async () => {
  const page = await newPage(390);
  await page.goto(`${BASE}/login`);
  await page.click('.auth-page .lang-switch');
  await page.waitForFunction(() => document.documentElement.lang === 'en');
  check('login page switches to English and LTR', await page.evaluate(() => document.documentElement.lang === 'en' && document.documentElement.dir === 'ltr'));
  check('English sign-in heading is visible', (await page.locator('.auth-form-heading h2').innerText()) === 'Welcome back');
  await page.click('[data-testid="theme-toggle"]');
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark');
  check('dark theme toggles on login page', await page.evaluate(() => document.documentElement.dataset.theme === 'dark'));
  const dimensions = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    page: document.documentElement.scrollWidth,
    form: document.querySelector('.auth-shell').getBoundingClientRect().width,
  }));
  check('small login page has no horizontal overflow', dimensions.page <= dimensions.viewport + 1, JSON.stringify(dimensions));
  await page.close();
});

await block('leave feature enforces view-only controls and creates/submits against the documented API', async () => {
  const page = await newPage();
  page.currentUserResponse = {
    status: 200,
    body: hrPermissionUser(['HR.LEAVE.VIEW', 'HR.LEAVE.MANAGE']),
  };
  const writes = [];
  await page.route('**/api/hr/leave/**', async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (request.method() === 'POST') {
      const requestBody = request.postData();
      writes.push({
        path,
        body: path.endsWith('/attachments') ? requestBody : requestBody ? JSON.parse(requestBody) : null,
      });
      if (path === '/api/hr/leave/requests') {
        await route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify({ leaveRequestId: 71, leaveTypeId: 5, requestStatus: 1 }) });
      } else if (path === '/api/hr/leave/requests/71/submit') {
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ leaveRequestId: 71, leaveTypeId: 5, requestStatus: 2 }) });
      } else if (path.endsWith('/attachments')) {
        await route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify({ attachmentId: 15, fileName: 'proof.pdf' }) });
      } else {
        await route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
      }
      return;
    }
    const body = path.endsWith('/types')
      ? [
          { leaveTypeId: 4, leaveName: 'Annual', requiresAttachment: false },
          { leaveTypeId: 5, leaveName: 'Medical', requiresAttachment: true },
        ]
      : [];
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
  });
  await mockLogin(page, { status: 200, body: validSession() });
  await page.goto(`${BASE}/`);
  await page.fill('#auth-user-name', 'mock-user');
  await page.fill('#auth-password', 'mock-password');
  await page.click('[data-testid="login-submit"]');
  await page.waitForURL('**/hr/leave');
  await page.getByRole('heading', { name: 'إدارة الإجازات' }).waitFor();
  check('leave page reads only documented backend resources', await page.locator('.hr-operations-page').count() === 1);
  await page.locator('.hr-operations-form select').selectOption('5');
  await page.locator('.hr-operations-form input[type="date"]').nth(0).fill('2027-01-10');
  await page.locator('.hr-operations-form input[type="date"]').nth(1).fill('2027-01-12');
  await page.locator('.hr-operations-form input[type="file"]').setInputFiles({
    name: 'proof.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('proof'),
  });
  await page.locator('.hr-operations-form input[maxlength="100"]').fill('medical-proof');
  await page.locator('.hr-operations-form button[type="submit"]').click();
  await page.getByRole('button', { name: 'إرسال الطلب' }).waitFor();
  await page.getByRole('button', { name: 'إرسال الطلب' }).click();
  await page.waitForFunction(() => document.querySelector('[role="status"]')?.textContent.includes('أرسل الخادم'));
  const uploaded = writes.find((write) => write.path.endsWith('/attachments'));
  check('leave create, multipart attachment, and submit use documented paths and fields', writes.length === 3
    && writes[0].path === '/api/hr/leave/requests'
    && writes[0].body.leaveTypeId === 5
    && writes[0].body.startDate === '2027-01-10'
    && uploaded?.body.includes('name="file"')
    && uploaded?.body.includes('name="documentPurpose"')
    && uploaded?.body.includes('medical-proof')
    && writes[2].path === '/api/hr/leave/requests/71/submit');
  await page.close();

  const viewOnly = await newPage();
  viewOnly.currentUserResponse = { status: 200, body: hrPermissionUser(['HR.LEAVE.VIEW']) };
  let blockedWriteCount = 0;
  await viewOnly.route('**/api/hr/leave/**', async (route) => {
    if (route.request().method() !== 'GET') blockedWriteCount += 1;
    const path = new URL(route.request().url()).pathname;
    if (path === '/api/hr/leave/requests') {
      await route.fulfill({ status: 403, contentType: 'application/problem+json', body: JSON.stringify({ title: 'Forbidden' }) });
      return;
    }
    const body = path.endsWith('/types') ? [{ leaveTypeId: 4, leaveName: 'Annual' }] : [];
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
  });
  await mockLogin(viewOnly, { status: 200, body: validSession() });
  await viewOnly.goto(`${BASE}/`);
  await viewOnly.fill('#auth-user-name', 'mock-user');
  await viewOnly.fill('#auth-password', 'mock-password');
  await viewOnly.click('[data-testid="login-submit"]');
  await viewOnly.waitForURL('**/hr/leave');
  await viewOnly.getByRole('alert').waitFor();
  check('view-only permission omits the leave creation form', await viewOnly.locator('.hr-operations-form').count() === 0);
  check('view-only page does not issue write requests', blockedWriteCount === 0);
  check('Backend 403 is surfaced to the authorized route without fabricated data', await viewOnly.getByRole('alert').count() === 1);
  check('approval tab is hidden without HR.LEAVE.APPROVE', await viewOnly.getByRole('tab', { name: 'الموافقات' }).count() === 0);
  await viewOnly.close();

  const approver = await newPage();
  approver.currentUserResponse = { status: 200, body: hrPermissionUser(['HR.LEAVE.APPROVE']) };
  await approver.route('**/api/hr/leave/**', async (route) => {
    const path = new URL(route.request().url()).pathname;
    const body = path.endsWith('/approvals')
      ? [{ leaveRequestId: 72, leaveTypeName: 'Annual', requestStatus: 2 }]
      : [];
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
  });
  await mockLogin(approver, { status: 200, body: validSession() });
  await approver.goto(`${BASE}/`);
  await approver.fill('#auth-user-name', 'mock-user');
  await approver.fill('#auth-password', 'mock-password');
  await approver.click('[data-testid="login-submit"]');
  await approver.waitForURL('**/hr/leave');
  await approver.getByRole('heading', { name: 'طلبات مسندة للموافقة' }).waitFor();
  check('approver can read assigned leave queue but no ambiguous decision action is exposed',
    await approver.getByRole('button', { name: /اعتماد|رفض/ }).count() === 0);
  await approver.close();

  const denied = await newPage();
  let forbiddenFeatureRequests = 0;
  await denied.route('**/api/hr/leave/**', async (route) => {
    forbiddenFeatureRequests += 1;
    await route.fulfill({ status: 403, contentType: 'application/problem+json', body: JSON.stringify({ title: 'Forbidden' }) });
  });
  await mockLogin(denied, { status: 200, body: validSession() });
  await denied.goto(`${BASE}/`);
  await denied.fill('#auth-user-name', 'mock-user');
  await denied.fill('#auth-password', 'mock-password');
  await denied.click('[data-testid="login-submit"]');
  await denied.waitForURL('**/access-denied');
  await denied.goto(`${BASE}/hr/leave`);
  await denied.getByRole('alert').waitFor();
  check('unprivileged user cannot navigate directly to the leave route', forbiddenFeatureRequests === 0);
  await denied.close();
});

await block('attendance page applies documented date filters and records an authenticated event', async () => {
  const page = await newPage();
  page.currentUserResponse = {
    status: 200,
    body: hrPermissionUser(['HR.ATTENDANCE.VIEW', 'HR.ATTENDANCE.MANAGE']),
  };
  const requests = [];
  await page.route('**/api/hr/attendance/**', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    requests.push({ method: request.method(), path: url.pathname, from: url.searchParams.get('from'), to: url.searchParams.get('to'), body: request.postData() });
    if (request.method() === 'POST') {
      await route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify({ attendanceEventId: 91, eventType: 3, occurredAt: '2027-01-10T09:00:00Z' }) });
    } else {
      await route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
    }
  });
  await mockLogin(page, { status: 200, body: validSession() });
  await page.goto(`${BASE}/`);
  await page.fill('#auth-user-name', 'mock-user');
  await page.fill('#auth-password', 'mock-password');
  await page.click('[data-testid="login-submit"]');
  await page.waitForURL('**/hr/attendance');
  const dateTo = new Date();
  const dateFrom = new Date(dateTo);
  dateFrom.setDate(dateFrom.getDate() - 12);
  const from = dateFrom.toISOString().slice(0, 10);
  const to = dateTo.toISOString().slice(0, 10);
  await page.locator('.hr-operations-date-range input[type="date"]').nth(0).fill(from);
  await page.locator('.hr-operations-date-range input[type="date"]').nth(1).fill(to);
  await page.locator('.hr-operations-tabs button').filter({ hasText: 'الأحداث' }).click();
  const forms = page.locator('.hr-operations-form');
  await forms.locator('select').selectOption('3');
  await forms.locator('input[type="datetime-local"]').fill('2027-01-10T09:00');
  await forms.locator('button[type="submit"]').click();
  await page.waitForFunction(() => document.querySelector('[role="status"]')?.textContent.includes('سجّل الخادم'));
  check('attendance reads send only documented from/to date filters', requests.some((request) =>
    request.method === 'GET' && request.path === '/api/hr/attendance/days'
    && request.from === from && request.to === to));
  const eventWrite = requests.find((request) => request.method === 'POST');
  const eventBody = JSON.parse(eventWrite?.body || '{}');
  check('attendance event write uses the documented request shape without employeeId', eventWrite?.path === '/api/hr/attendance/events'
    && eventBody.eventType === 3 && typeof eventBody.occurredAt === 'string' && !('employeeId' in eventBody));
  await page.close();
});

await browser.close();
const failed = results.filter((result) => !result.ok).length;
console.log(`\nSUMMARY: ${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
