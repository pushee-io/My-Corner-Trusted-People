/* global __dirname */
// Test-only React Native Web rendering of the actual Home screen/components.
// Never imported by the app. No account, network data, native or device claims.
const fs = require('node:fs');
const { Buffer } = require('node:buffer');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { pathToFileURL } = require('node:url');
const comparisonBase = '0f8ee3184a0d2e1fdbf1415da667efc1799d90b1';
const { transformSync } = require('@babel/core');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const Native = require('react-native-web');
const root = path.resolve(__dirname, '..');
const output = path.resolve(process.argv[2] ?? '/tmp/home-dashboard');
// Stable fixture clocks; the separate live motion process retains its real clock.
fs.mkdirSync(output, { recursive: true });
const h = React.createElement;
const feedOnly = process.argv.includes('--feed-only');
const renderOnly = process.argv.includes('--render-only');
const todayOnly = process.argv.includes('--today-only');
const capturedScenarios = [];
// RN Web's static renderer emits already-loaded data URLs. Deduplicate them
// after rendering into adjacent assets so the review archive stays portable/small.
const fixtureImages = new Map();
function fixtureImage(file) {
  if (!fixtureImages.has(file)) {
    const extension = path.extname(file).slice(1);
    const bytes = fs.readFileSync(file);
    const uri = `data:image/${extension === 'jpg' ? 'jpeg' : extension};base64,${bytes.toString('base64')}`;
    const asset = `assets/${fixtureImages.size}-${path.basename(file)}`;
    fs.mkdirSync(path.join(output, 'assets'), { recursive: true });
    fs.writeFileSync(path.join(output, asset), bytes);
    fixtureImages.set(file, { uri, asset });
  }
  return fixtureImages.get(file).uri;
}
const gardenPhoto = fixtureImage(path.join(__dirname, 'fixtures/garden.jpg'));
const glyphs = require('@expo/vector-icons/build/vendor/react-native-vector-icons/glyphmaps/Ionicons.json');
const font = fs
  .readFileSync(require.resolve('@expo/vector-icons/build/vendor/react-native-vector-icons/Fonts/Ionicons.ttf'))
  .toString('base64');
const artwork = fs.readFileSync(path.join(root, 'assets/navigation/MyCornerNavigation.ttf')).toString('base64');
const comparisonEvent = { id: 'sample-saved', title: 'Saturday repair café', startsAt: '2026-12-05T14:00:00Z' };
const post = {
  id: 'fixture-post',
  authorId: 'fixture-author',
  authorName: 'Ama K.',
  body: 'Our neighborhood cleanup starts at 8 AM on Saturday. Bring gloves if you have them. Everyone is welcome to join us at the community garden.',
  createdAt: '2026-10-10T08:00:00Z',
  likeCount: 4,
  comments: [{ id: 'fixture-comment' }],
  likedByMe: false,
  moderationStatus: 'clean',
  visibility: 'verified_neighborhood_members',
};
const illustration = (fill) =>
  'data:image/svg+xml;base64,' +
  Buffer.from(
    '<svg xmlns="http://www.w3.org/2000/svg" width="180" height="110"><rect width="180" height="110" fill="#f2f3ef"/><rect x="25" y="30" width="130" height="55" rx="12" fill="' +
      fill +
      '"/><path d="M35 85v15m110-15v15" stroke="#35483f" stroke-width="6"/></svg>',
  ).toString('base64');
const listings = ['Garden bench', 'Side table', 'Reading chair'].map((title, i) => ({
  id: 'fixture-' + i,
  title,
  priceGhs: [180, 90, 220][i],
  imageUrl: illustration(['#98ad9c', '#b9a588', '#87a5ab'][i]),
}));
for (const scenario of [
  { name: 'phone', width: 390, height: 844 },
  { name: 'today-before', width: 390, height: 940, today: 'before' },
  { name: 'today', width: 390, height: 940, today: 'after' },
  { name: 'today-empty', width: 390, height: 940, today: 'empty' },
  { name: 'home-full', width: 390, height: 1900 },
  { name: 'home-empty-full', width: 390, height: 1500, empty: true },
  { name: 'events-disabled', width: 390, height: 1900, eventsDisabled: true },
  { name: 'compact', width: 320, height: 760 },
  { name: 'tablet', width: 840, height: 1100 },
  { name: 'large-text', width: 390, height: 1100, scale: 1.6 },
  { name: 'empty', width: 390, height: 844, empty: true },
  { name: 'error', width: 390, height: 844, error: true },
  { name: 'search-phone', width: 390, height: 844, page: 'app/search.tsx', route: '/search' },
  { name: 'messages-phone', width: 390, height: 844, page: 'app/messages.tsx', route: '/messages' },
  { name: 'notifications-phone', width: 390, height: 844, page: 'app/notifications.tsx', route: '/notifications' },
  { name: 'settings-phone', width: 390, height: 844, page: 'app/settings.tsx', route: '/settings' },
  { name: 'settings-compact', width: 320, height: 900, page: 'app/settings.tsx', route: '/settings' },
  { name: 'ask-phone', width: 390, height: 844, ask: true },
  { name: 'ask-compact', width: 320, height: 900, ask: true },
  { name: 'ask-large-text', width: 390, height: 1200, scale: 1.6, ask: true },
  { name: 'hire-categories', width: 390, height: 844, page: 'app/hire/categories.tsx', route: '/hire/categories' },
  { name: 'hire-providers', width: 390, height: 1000, page: 'app/hire/providers.tsx', route: '/hire/providers' },
  { name: 'trust-phone', width: 390, height: 760, component: 'trust', route: '/hire/provider/fixture' },
  { name: 'feed-actions', width: 390, height: 844, component: 'feed', route: '/community' },
  { name: 'feed-compact', width: 320, height: 900, component: 'feed', route: '/community' },
  { name: 'feed-media', width: 390, height: 1100, component: 'feed', route: '/community', feedMedia: true },
  { name: 'feed-large-text', width: 390, height: 1400, scale: 1.6, component: 'feed', route: '/community' },
  { name: 'feed-tablet', width: 840, height: 1100, component: 'feed', route: '/community' },
  { name: 'focused-form', width: 390, height: 760, component: 'form', route: '/hire/request/new' },
  { name: 'critical-toast', width: 390, height: 760, component: 'toast' },
  { name: 'ai-thinking', width: 390, height: 430, motion: 'thinking', character: 'older-man' },
  { name: 'ai-answer', width: 390, height: 430, motion: 'answer', character: 'young-man' },
  { name: 'ai-attention', width: 390, height: 430, motion: 'attention', character: 'woman-purple' },
]) {
  if (feedOnly && scenario.component !== 'feed') continue;
  if (todayOnly && !scenario.today) continue;
  Date.now = () => Date.parse(scenario.today ? '2026-12-05T09:00:00Z' : '2026-10-11T02:00:00Z');
  capturedScenarios.push(scenario.name);
  const cache = new Map();
  function resource(load) {
    let data;
    if (typeof load === 'function' && load.name === 'loadCommunicationSnapshot')
      return {
        data: {
          unread: 3,
          notices: [{ id: 'fixture-unread', title: 'New update', createdAt: '2026-10-10T08:00:00Z' }],
        },
        loading: false,
        refresh: () => {},
      };
    if (scenario.page === 'app/hire/providers.tsx' && typeof load === 'function')
      return {
        data: load.toString().includes('loadDay2BProvidersByCategory')
          ? { items: [loadSource('src/lib/mock-data.ts').providers[0]] }
          : { count: 0, completedJobs: 46, reviews: [] },
        loading: false,
        refresh: () => {},
      };
    if (load === 'loadInbox')
      return {
        data: {
          conversations: ['Akosua Mensah', 'Kwame Owusu', 'Ama Boateng'].map((name, i) => ({
            id: 'fixture-thread-' + i,
            peerId: 'fixture-peer-' + i,
            name,
            preview: 'Thanks, see you at the agreed pickup time.',
            updatedAt: '2026-10-10T08:00:00Z',
            unread: i === 0 ? 2 : 0,
          })),
        },
        loading: false,
        refresh: () => {},
      };
    if (load === 'loadNotifications')
      return {
        data: [
          {
            id: 'fixture-notice',
            title: 'New message',
            body: 'You have a new message from your pickup conversation.',
            targetKind: 'message_received',
            createdAt: '2026-10-10T08:00:00Z',
          },
          {
            id: 'fixture-read',
            title: 'Request updated',
            body: 'Your request status has changed.',
            targetKind: 'hire_update',
            readAt: '2026-10-10T08:00:00Z',
            createdAt: '2026-10-09T08:00:00Z',
          },
        ],
        loading: false,
        refresh: () => {},
      };
    if (scenario.page === 'app/search.tsx' && typeof load === 'function')
      return { data: [], loading: false, refresh: () => {} };
    if (load === 'getCurrentCapabilities') data = { community: true, neighborhoodId: 'fixture-area' };
    else if (load === 'loadVerifiedNeighborhood') data = { name: 'East Legon', city: 'Accra' };
    else if (load === 'loadAskContext') data = { id: 'fixture-area', name: 'East Legon' };
    else if (load === 'loadAskQuota') data = undefined;
    else if (load === 'loadUnread') data = { unread: 3 };
    else if (load === 'loadHomeNotificationCount') data = 2;
    else if (load === 'loadHomeFeed') data = scenario.empty ? {} : { post };
    else if (load === 'loadHomeMarketplace') data = scenario.empty ? [] : listings;
    else if (load === 'loadHomeGroups')
      data = scenario.empty
        ? []
        : [
            {
              id: 'fixture-group-garden',
              image: gardenPhoto,
              name: 'Garden neighbors',
              description: 'Growing greener streets, together.',
              memberCount: 24,
              isMember: true,
            },
            {
              id: 'fixture-group-readers',
              name: 'Weekend readers',
              description: 'Good books and neighborhood conversation.',
              memberCount: 18,
              isMember: false,
            },
          ];
    else if (load === 'loadHomeEvents')
      data = {
        enabled: !scenario.eventsDisabled,
        todayEvent: scenario.today === 'after' ? comparisonEvent : undefined,
        events:
          scenario.empty || scenario.eventsDisabled
            ? []
            : [
                {
                  id: 'fixture-event',
                  image: gardenPhoto,
                  title: 'Community garden morning',
                  startsAt: '2026-10-17T08:00:00Z',
                  timezone: 'Africa/Accra',
                  areaLabel: 'East Legon · Accra',
                  isGoing: true,
                },
                {
                  id: 'fixture-event-readers',
                  title: 'Saturday book exchange',
                  startsAt: '2026-10-24T10:00:00Z',
                  timezone: 'Africa/Accra',
                  areaLabel: 'East Legon · Accra',
                  isGoing: false,
                },
              ],
      };
    else if (load === 'loadHomeBroadcast') {
      const latest = {
        id: 'fixture-broadcast',
        agencyName: 'Community Services · test fixture',
        title: 'Scheduled maintenance',
        body: 'Routine maintenance on Tuesday. Please check the full notice for times.',
      };
      data = scenario.empty
        ? undefined
        : scenario.today === 'before'
          ? latest
          : {
              todayNotice:
                scenario.today === 'after'
                  ? {
                      id: 'sample-notice',
                      neighborhoodId: 'fixture-area',
                      scope: 'neighborhood',
                      agencyName: 'Sample parks office',
                      title: 'Park entrance reopens today',
                      publishedAt: '2026-12-05T08:00:00Z',
                      moderationStatus: 'clean',
                      isAgencyApproved: true,
                    }
                  : undefined,
              latest,
            };
    } else
      data = {
        requests: Array.from({ length: 28 }, (_, i) => ({
          id: String(i),
          status: 'Submitted',
          createdAt: '2026-01-01',
          statusTimeline: [],
        })),
        providers: {},
      };
    const failed =
      scenario.error &&
      ['loadHomeFeed', 'loadHomeMarketplace', 'loadHomeGroups', 'loadHomeEvents', 'loadHomeBroadcast'].includes(load);
    return {
      data: failed ? undefined : data,
      error: failed ? 'Fixture offline state' : undefined,
      loading: false,
      refresh: () => {},
    };
  }
  function scaledTextStyle(style) {
    if (!scenario.scale) return style;
    const resolved = Native.StyleSheet.flatten(style) ?? {};
    return [
      style,
      {
        fontSize: (resolved.fontSize ?? 14) * scenario.scale,
        lineHeight: (resolved.lineHeight ?? (resolved.fontSize ?? 14) * 1.4) * scenario.scale,
      },
    ];
  }
  function loadSource(relative) {
    if (cache.has(relative)) return cache.get(relative);
    const source =
      scenario.today === 'before' && relative === 'app/home.tsx'
        ? execFileSync('git', ['show', comparisonBase + ':mobile/app/home.tsx'], { cwd: root, encoding: 'utf8' })
        : fs.readFileSync(path.join(root, relative), 'utf8');
    const result = transformSync(source, {
      filename: relative,
      babelrc: false,
      configFile: false,
      presets: [
        [require.resolve('@babel/preset-env'), { targets: { node: 'current' } }],
        require.resolve('@babel/preset-typescript'),
        [require.resolve('@babel/preset-react'), { runtime: 'automatic' }],
      ],
    });
    const module = { exports: {} };
    function sourceRequire(name) {
      if (name === 'react-native')
        return {
          ...Native,
          useWindowDimensions: () => ({
            width: scenario.width,
            height: scenario.height,
            fontScale: scenario.scale ?? 1,
          }),
          Text: (props) => h(Native.Text, { ...props, style: scaledTextStyle(props.style) }),
          TextInput: (props) => h(Native.TextInput, { ...props, style: scaledTextStyle(props.style) }),
        };
      if (name === '@react-native-community/netinfo')
        return { useNetInfo: () => ({ isConnected: true, isInternetReachable: true }) };
      if (name === 'react-native-safe-area-context')
        return { SafeAreaView: Native.View, useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }) };
      if (name === 'expo-router')
        return {
          usePathname: () => scenario.route ?? (scenario.ask ? '/ask' : '/home'),
          useLocalSearchParams: () => ({}),
          useFocusEffect: () => {},
          router: { push: () => {}, navigate: () => {} },
        };
      if (name === '@expo/vector-icons')
        return {
          Ionicons: ({ name: icon, size, color }) =>
            h(
              Native.Text,
              { style: { fontFamily: 'Ionicons', fontSize: size, color } },
              String.fromCodePoint(glyphs[icon] ?? glyphs['ellipse-outline']),
            ),
        };
      if (name.endsWith('NavigationArtwork'))
        return {
          NavigationArtwork: ({ name: icon, size, color }) =>
            h(
              Native.Text,
              { style: { fontFamily: 'MyCornerNavigation', fontSize: size, color } },
              String.fromCodePoint(icon === 'hire' ? 0xe900 : 0xe901),
            ),
        };
      if (name.endsWith('WebSafeLink')) return { WebSafeLink: ({ children }) => children };
      if (name.endsWith('MediaGallery'))
        return {
          MediaGallery: ({ parentId }) =>
            scenario.feedMedia && parentId === post.id
              ? h(Native.Image, {
                  source: { uri: gardenPhoto },
                  accessibilityLabel: 'Test-only garden photo',
                  resizeMode: 'cover',
                  style: { width: '100%', height: 180, borderRadius: 10 },
                })
              : null,
        };
      if (name.endsWith('MediaThumbnail')) return { MediaThumbnail: () => null };
      if (name.endsWith('MediaAvatar'))
        return {
          MediaAvatarCollection: ({ children }) => children,
          MediaAvatar: ({ name: publicName, size = 44 }) =>
            h(
              Native.View,
              {
                style: {
                  width: size,
                  height: size,
                  borderRadius: size / 2,
                  backgroundColor: '#e8f0eb',
                  alignItems: 'center',
                  justifyContent: 'center',
                },
              },
              h(Native.Text, { style: { color: '#0e6b50' } }, publicName[0]),
            ),
        };
      if (name.endsWith('useAICharacter'))
        return {
          useAICharacter: () => ({
            character: loadSource('src/lib/ai-characters.ts').findAICharacter(scenario.character),
            selectCharacter: () => {},
          }),
        };
      if (name.endsWith('useProtectedResource')) return { useProtectedResource: resource };
      if (name.endsWith('useMessagingResource'))
        return { useMessagingResource: resource, usePrivateSessionKey: () => 'fixture' };
      if (name.endsWith('.png'))
        return {
          uri: fixtureImage(path.resolve(root, path.dirname(relative), name)),
        };
      if (name === 'expo-crypto') return { randomUUID: () => 'fixture-nonce' };
      if (name.includes('community-actions') && name.startsWith('@/lib/'))
        return new Proxy({}, { get: () => () => ({}) });
      if (name === '@/lib/search-repository') return { searchRepository: { search: () => [] } };
      if (name === '@/lib/events-feature') return { isEventsClientEnabled: () => false };
      if (
        name.startsWith('@/lib/') &&
        ![
          '@/lib/home-today',
          '@/lib/active-requests',
          '@/lib/navigation-layout',
          '@/lib/mock-data',
          '@/lib/ai-characters',
          '@/lib/ai-character-motion',
          '@/lib/feed-time',
          '@/lib/event-lifecycle',
          '@/lib/communication-notices',
          '@/lib/feed-share',
          '@/lib/events-format',
          '@/lib/reputation-signals',
        ].includes(name)
      )
        return new Proxy({}, { get: (_target, key) => (key === 'previewImage' ? () => undefined : key) });
      if (name.startsWith('@/') || name.startsWith('.')) {
        const local = name.startsWith('@/') ? 'src/' + name.slice(2) : path.join(path.dirname(relative), name);
        return loadSource(local + (fs.existsSync(path.join(root, local + '.tsx')) ? '.tsx' : '.ts'));
      }
      return require(name);
    }
    new Function('require', 'module', 'exports', '__DEV__', result.code)(sourceRequire, module, module.exports, false);
    cache.set(relative, module.exports);
    return module.exports;
  }
  const Preview = () => {
    const Screen = loadSource('src/components/Screen.tsx').Screen;
    const signals = [
      { id: 'phone', label: 'Phone verified', value: 'Yes' },
      { id: 'jobs', label: 'Completed jobs', value: '12' },
      { id: 'response', label: 'Response rate', value: '92%' },
      { id: 'recommend', label: 'Would recommend', value: '100%' },
    ];
    const action = h(
      Native.Pressable,
      { style: { backgroundColor: '#0E6B50', padding: 16, borderRadius: 12 } },
      h(Native.Text, { style: { color: 'white', fontWeight: '700', textAlign: 'center' } }, 'Review request'),
    );
    const body =
      scenario.component === 'trust'
        ? h(
            Native.View,
            { style: { gap: 12 } },
            h(loadSource('src/components/TrustSignals.tsx').VerifiedProviderBadge, { phoneVerified: true }),
            h(loadSource('src/components/TrustSignals.tsx').TrustSignals, { signals }),
          )
        : scenario.component === 'feed'
          ? h(
              Native.View,
              { style: { gap: 16 } },
              h(Native.Text, { style: { fontSize: 18, fontWeight: '700' } }, 'What’s happening, neighbor?'),
              ...[
                { ...post, likedByMe: true },
                {
                  ...post,
                  id: 'fixture-second',
                  authorName: 'Kojo Mensah',
                  createdAt: '2026-10-11T01:45:00Z',
                  body: 'Does anyone know when the book exchange starts on Saturday?',
                  likeCount: 0,
                  comments: [],
                  moderationStatus: 'pending',
                },
              ].map((fixturePost) =>
                h(loadSource('src/components/FeedPostCard.tsx').FeedPostCard, {
                  key: fixturePost.id,
                  post: fixturePost,
                  mediaRefresh: 0,
                  liking: false,
                  reporting: false,
                  replying: false,
                  onLike: () => {},
                  onReport: () => {},
                  children: () => h(Native.Text, null, 'Test-only reply content'),
                }),
              ),
            )
          : scenario.component === 'form'
            ? h(
                Native.View,
                { style: { gap: 12 } },
                h(Native.Text, null, 'Job title'),
                h(Native.TextInput, {
                  placeholder: 'What do you need help with?',
                  style: { borderWidth: 1, borderColor: '#7A867E', padding: 16, borderRadius: 12 },
                }),
                h(Native.Text, null, 'Describe your request'),
                h(Native.TextInput, {
                  multiline: true,
                  style: { height: 150, borderWidth: 1, borderColor: '#7A867E', padding: 16, borderRadius: 12 },
                }),
              )
            : h(Native.Text, { style: { color: '#526479' } }, 'Neighborhood updates appear here.');
    const page = h(
      Screen,
      {
        title:
          scenario.component === 'form'
            ? 'Create request'
            : scenario.component === 'feed'
              ? 'Neighborhood feed'
              : scenario.component === 'trust'
                ? 'Provider trust'
                : 'Notifications',
        footer: scenario.component === 'form' ? action : undefined,
      },
      body,
    );
    return scenario.component === 'toast'
      ? h(
          Native.View,
          { style: { flex: 1 } },
          page,
          h(loadSource('src/components/NoticeToast.tsx').NoticeToastOverlay, {
            notice: { id: 'fixture-critical', title: 'Emergency neighborhood update', priority: 'emergency' },
            onOpen: () => {},
            onDismiss: () => {},
          }),
        )
      : page;
  };
  const Home = scenario.component
    ? Preview
    : scenario.motion
      ? () =>
          h(
            Native.View,
            { style: { padding: 16, backgroundColor: '#FAFBF9' } },
            h(loadSource('src/components/AICharacterExperience.tsx').AICharacterExperience, {
              character: loadSource('src/lib/ai-characters.ts').findAICharacter(scenario.character),
              selectCharacter: () => {},
              state: scenario.motion,
            }),
          )
      : loadSource(scenario.page ?? (scenario.ask ? 'app/ask.tsx' : 'app/home.tsx')).default;
  Native.AppRegistry.registerComponent('Home-' + scenario.name, () => Home);
  const { element, getStyleElement } = Native.AppRegistry.getApplication('Home-' + scenario.name);
  let markup = renderToStaticMarkup(element);
  for (const { uri, asset } of fixtureImages.values()) markup = markup.replaceAll(uri, asset);
  const html =
    '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    renderToStaticMarkup(getStyleElement()) +
    '<style>@font-face{font-family:Ionicons;src:url(data:font/ttf;base64,' +
    font +
    ')}@font-face{font-family:MyCornerNavigation;src:url(data:font/ttf;base64,' +
    artwork +
    ')}html,body{margin:0;height:100%;background:#FAFBF9}body>div{height:100%}body:has(>aside)>div{height:calc(100% - 22px)}</style></head><body>' +
    (scenario.today
      ? '<aside style="background:#eef3ef;color:#264c3f;height:22px;box-sizing:border-box;padding:5px 12px;font:600 11px sans-serif">SAMPLE DATA · HOME COMPARISON</aside>'
      : '') +
    markup +
    '</body></html>';
  const file = path.join(output, 'home-' + scenario.name + '.html');
  fs.writeFileSync(file, html);
  if (renderOnly) continue;
  const screenshot = path.join(output, 'home-' + scenario.name + '.png');
  execFileSync(
    process.env.CHROME_BIN ?? 'google-chrome',
    [
      '--headless=new',
      '--no-sandbox',
      '--disable-gpu',
      '--hide-scrollbars',
      '--force-device-scale-factor=1',
      '--virtual-time-budget=1500',
      '--window-size=' + scenario.width + ',' + scenario.height,
      '--screenshot=' + screenshot,
      pathToFileURL(file).href,
    ],
    { stdio: ['ignore', 'ignore', 'pipe'], timeout: 30000 },
  );
  console.log('HOME_SCREENSHOT ' + scenario.name + ' ' + fs.readFileSync(screenshot).toString('base64'));
}
fs.writeFileSync(
  path.join(output, 'evidence.json'),
  JSON.stringify(
    {
      renderer:
        'Actual Home, Ask, Search, inbox, notifications and Settings through React Native Web with test-only fixtures',
      native: false,
      authenticatedData: false,
      scenarios: capturedScenarios,
      notes: [
        'Feed uses the actual production FeedPostCard and action bar; public identity, media and content are test-only fixtures. No authenticated/native-device claim.',
      ],
    },
    null,
    2,
  ),
);

if (!feedOnly && !renderOnly)
  execFileSync(
    process.execPath,
    [path.join(__dirname, 'capture-character-motion.cjs'), path.join(output, 'character-motion')],
    { stdio: 'inherit' },
  );
