'use strict';

const React = require('react');
const ReactDOM = require('react-dom');
const Router = require('react-router-component');
const Locations = Router.Locations;
const Location = Router.Location;
const NotFound = Router.NotFound;
const { default: TransitionGroup } = require('react-transition-group/TransitionGroup');
const { default: CSSTransition } = require('react-transition-group/CSSTransition');
const adapter = require('webrtc-adapter');
const sylkrtc = require('sylkrtc');
const sylkLocationSharing = sylkrtc.locationSharing;
const cloneDeep = require('lodash/cloneDeep');
const debug = require('debug');
const DigestAuthRequest = require('digest-auth-request');
// Polyfill
const io = require('intersection-observer');

const RegisterBox = require('./components/RegisterBox');
const ReadyBox = require('./components/ReadyBox');
const Call = require('./components/Call');
const CallByUriBox = require('./components/CallByUriBox');
const CallCompleteBox = require('./components/CallCompleteBox');
const Chat = require('./components/Chat');
const ChatCall = require('./components/Chat/Call');
const Conference = require('./components/Conference');
const ConferenceByUriBox = require('./components/ConferenceByUriBox');
const AudioPlayer = require('./components/AudioPlayer');
const ErrorPanel = require('./components/ErrorPanel');
const FooterBox = require('./components/FooterBox');
const StatusBox = require('./components/StatusBox');
const IncomingCallModal = require('./components/IncomingCallModal');
const IncomingCallWindow = require('./components/IncomingCallWindow');
const NotificationCenter = require('./components/NotificationCenter');
const LoadingScreen = require('./components/LoadingScreen');
const RedialScreen = require('./components/RedialScreen');
const MessagesLoadingScreen = require('./components/MessagesLoadingScreen');
const NavigationBar = require('./components/NavigationBar');
const Preview = require('./components/Preview').default;
const ScreenSharingModal = require('./components/ScreenSharingModal');
const { default: ScreenShareRequestModal } = require('./components/ScreenShareRequestModal');
const ShortcutsModal = require('./components/ShortcutsModal');
const EncryptionModal = require('./components/EncryptionModal');
const ImportModal = require('./components/ImportModal');
const ReportAbuseModal = require('./components/ReportAbuseModal').default;
const NewDeviceModal = require('./components/NewDeviceModal');
const LogoutModal = require('./components/LogoutModal');
const ParticipantAudioManager = require('./components/ParticipantAudioManager');
const AddressBookProvider = require('./AddressbookProvider').default;
const ConfigProvider = require('./ConfigProvider').default;
const PreferencesProvider = require('./PreferencesProvider').default;

const utils = require('./utils');
const config = require('./config');
const guideMarker = require('./guideMarker');
const { declareCallCapabilities } = require('./CallCapabilities');
const storage = require('./storage');
const { v4: uuidv4 } = require('uuid');
const messageStorage = require('./messageStorage');
const locationSharing = require('./locationSharing');
const addressbookStorage = require('./addressbookStorage');
const keyStorage = require('./keyStorage');
const zrtpStorage = require('./zrtpStorage');
const cacheStorage = require('./cacheStorage');
const history = require('./history');

// attach debugger to the window for console access
window.blinkDebugger = debug;

const DEBUG = debug('blinkrtc:App');

// Application modes
const MODE_NORMAL = Symbol('mode-normal');
const MODE_PRIVATE = Symbol('mode-private');
const MODE_GUEST_CALL = Symbol('mode-guest-call');
const MODE_GUEST_CONFERENCE = Symbol('mode-guest-conference');

const { default: PreferencesModal } = require('./components/PreferencesModal');

const isWayland = Boolean(window.process && window.process.platform === 'linux'
    && ((window.process.env && window.process.env.XDG_SESSION_TYPE) || '').toLowerCase() === 'wayland');


class Blink extends React.Component {
    constructor() {
        super();
        this._initialSstate = {
            accountId: '',
            password: '',
            displayName: '',
            account: null,
            registrationState: null,
            currentCall: null,
            connection: null,
            contactCache: new Map(),
            originDeviceId: '',
            oldMessages: {},
            inboundCall: null,
            showIncomingModal: false,
            showPreferencesModal: false,
            showScreenSharingModal: false,
            showShortcutsModal: false,
            showImportModal: false,
            showEncryptionModal: false,
            showLogoutModal: false,
            status: null,
            targetUri: '',
            missedTargetUri: '',
            loading: null,
            mode: MODE_PRIVATE,
            localMedia: null,
            generatedVideoTrack: false,
            history: [],
            serverHistory: [],
            propagateKeyPress: false,
            showRedialScreen: false,
            resumeCall: false,
            messagesLoading: false,
            messagesLoadingProgress: false,
            importMessage: {},
            export: false,
            transmitKeys: false,
            showNewDeviceModal: false,
            enableMessaging: false,
            haveFocus: false,
            unreadMessages: 0,
            unreadCallMessages: 0,
            storageLoadEmpty: false,
            domain: null,
            callStereo: false,
            failureReason: null,
            showReportAbuse: false,
            reportContext: {},
            // Incoming "please share your screen" prompt. callId pins it
            // to the call it arrived on, so an answer can never be sent
            // on a different call the user has since started.
            screenShareRequestModal: {
                show: false,
                fromUri: null,
                fromName: null,
                requestId: null,
                expiresAt: null,
                callId: null
            }
        };
        this.state = Object.assign({}, this._initialSstate);

        this.__notificationCenter = null;

        // ES6 classes no longer autobind
        [
            'connect',
            'connectionStateChanged',
            'registrationStateChanged',
            'callStateChanged',
            'inboundCallStateChanged',
            'hasFocus',
            'hasNoFocus',
            'setFocusEvents',
            'handleCallByUri',
            'handleConferenceByUri',
            'handleRetry',
            'handleRegistration',
            'startCall',
            'startChatCall',
            'startConference',
            'answerCall',
            'resumeCall',
            'rejectCall',
            'hangupCall',
            'outgoingCall',
            'incomingCall',
            'missedCall',
            'importKey',
            'useExistingKey',
            'enableMessaging',
            'loadMessages',
            'incomingMessage',
            'outgoingMessage',
            'sendingMessage',
            'removeMessage',
            'messageStateChanged',
            'sendingDispositionNotification',
            'syncConversations',
            'readConversation',
            'removeConversation',
            'toggleMute',
            'conferenceInvite',
            'notificationCenter',
            'escalateToConference',
            'login',
            'logout',
            'ready',
            'call',
            'callByUri',
            'callComplete',
            'chat',
            'conference',
            'conferenceByUri',
            'notSupported',
            'checkRoute',
            'startPreview',
            'preview',
            'main',
            'navbar',
            'switchScreensharing',
            'toggleScreenSharingModal',
            'screenShareRequested',
            'acceptScreenShareRequest',
            'declineScreenShareRequest',
            'closeScreenShareRequestModal',
            'togglePreferencesModal',
            'toggleShortcutsModal',
            'toggleEncryptionModal',
            'toggleImportModal',
            'togglePropagateKeyPress',
            'toggleRedialScreen',
            'toggleNewDeviceModal',
            'toggleLogoutModal',
            'getLocalScreen',
            'getServerHistory',
            'getLocalMediaGuestWrapper',
            'getLocalMedia',
            'toggleChatInCall',
            'toggleChatInConference',
            'chatWrapper',
            'saveConferenceState',
            'getConferenceState',
            'onAddressbookReady',
            'updateAddressbook',
            'onConfigReady',
            'switchConferenceStereo',
            'callStereoChanged',
            'openReportAbuse',
            'closeReportAbuse',
            'sendAbuseReport',
            'publicKeyAdded'
        ].forEach((name) => {
            this[name] = this[name].bind(this);
        });
        this.participantsToInvite = null;
        this.redirectTo = null;
        this.prevPath = null;
        this.shouldUseHashRouting = false;
        this.muteIncoming = false;
        this.connectionNotification = null;
        this.resumeVideoCall = true;
        this.isRetry = false;
        this.entryPath = '';
        this.lastMessageFocus = '';
        this.retransmittedMessages = [];
        this.unreadTimer = null;
        this.screenShareRequestExpiryTimer = null;
        this.showCall = true;
        this.savedConferenceState = null;
        this.wasConnected = false;
        this.loggingOut = false;
        this.messagesSynced = false;
        this.addressbookReady = false;
        this.addingContacts = new Set();

        // Check if we should use hash routing
        if (typeof window.process !== 'undefined') {
            if (window.process.versions.electron !== '') {
                this.shouldUseHashRouting = true;
            }
        }

        storage.initialize(this.shouldUseHashRouting);

        // Refs
        this.router = React.createRef();
        this.audioPlayerInbound = React.createRef();
        this.audioPlayerOutbound = React.createRef();
        this.audioPlayerHangup = React.createRef();
        this.notificationCenterRef = React.createRef();

        this.remoteAudio = React.createRef();
        this.audioManager = React.createRef();
        this.addressbookRef = React.createRef();
        this.preferencesRef = React.createRef();

        if (window.location.hash.startsWith('#!/')) {
            this.redirectTo = window.location.hash.replace('#!', '');
        } else {
            // Disallowed routes, they will rendirect to /login
            const disallowedRoutes = new Set(['/', '/ready', '/call', '/chat', '/preview']);

            if (disallowedRoutes.has(window.location.pathname)) {
                this.redirectTo = '/login';
            }

            if (/^\/conference\/?$/g.test(window.location.pathname)) {
                this.redirectTo = `/conference/${utils.generateRandomNumber()}`;
            }
        }
    }

    get _notificationCenter() {
        // getter to lazy-load the NotificationCenter ref
        if (!this.__notificationCenter) {
            this.__notificationCenter = this.notificationCenterRef.current;
        }
        return this.__notificationCenter;
    }

    get originAgent() {
        return `Blink ${this.shouldUseHashRouting ? 'Desktop' : 'Web'} PACKAGE_VERSION`;
    }

    componentDidMount() {
        if (this.redirectTo) {
            window.location.replace(this.redirectTo);
            return;
        }

        history.load().then((entries) => {
            if (entries) {
                this.setState({ history: entries });
            }
        });

        // Load contact cache
        storage.get('contactCache').then((cache) => {
            if (cache) {
                this.setState({ contactCache: new Map(cache) })
            }
        });

        // One id for this installation, for the addressbook's origin stamps and notifications (it is not the zRTP
        // device id, which belongs to an account). Made on first use.
        storage.get('addressbookOriginDeviceId').catch(() => null).then((id) => {
            if (typeof id === 'string' && id) {
                this.setState({ originDeviceId: id });
            } else {
                const created = uuidv4();
                this.setState({ originDeviceId: created });
                Promise.resolve(storage.set('addressbookOriginDeviceId', created)).catch(() => {});
            }
        });

        if (!window.RTCPeerConnection) {
            setTimeout(() => {
                this.router.current.navigate('/not-supported');
            });
        }

        if (this.shouldUseHashRouting) {
            setTimeout(() => {
                this.router.current.navigate('/login');
            });
        }
        // prime the ref
        DEBUG('NotificationCenter ref: %o', this._notificationCenter);
        document.addEventListener('keydown', (event) => {
            if (!this.state.propagateKeyPress) {
                switch (event.key) {
                    case '?':
                        event.preventDefault();
                        this.toggleShortcutsModal();
                        break;
                    default:
                        break;
                }
            }
        });
    }

    connectionStateChanged(oldState, newState) {
        DEBUG(`Connection state changed! ${oldState} -> ${newState}`);
        switch (newState) {
            case 'closed':
                this.setState({ connection: null, loading: null });
                break;
            case 'ready':
                this.wasConnected = true;
                if (this.connectionNotification !== null) {
                    this._notificationCenter.removeNotification(this.connectionNotification);
                    this.connectionNotification = null;
                }
                if (this.state.showRedialScreen === true) {
                    this.toggleRedialScreen(true);
                }
                if (this.state.accountId) {
                    this.processRegistration(this.state.accountId, this.state.password, this.state.displayName);
                } else {
                    this.setState({ loading: null });
                }
                break;
            case 'disconnected':
                this.audioPlayerOutbound.current.stop();
                this.audioPlayerInbound.current.stop();

                if (this.state.localMedia) {
                    if (this.state.localMedia.getVideoTracks().length === 0) {
                        this.resumeVideoCall = false;
                    } else if (this.state.localMedia.getVideoTracks()[0].readyState === 'ended') {
                        this.resumeVideoCall = false;
                    }
                    sylkrtc.utils.closeMediaStream(this.state.localMedia);
                }

                if (this.state.currentCall) {
                    if (this.state.currentCall.direction === 'outgoing') {
                        this.toggleRedialScreen(false);
                    } else {
                        this.router.current.navigate(this.entryPath);
                    }
                    this.state.currentCall.removeListener('stateChanged', this.callStateChanged);
                    this.state.currentCall.terminate();
                }

                if (this.state.inboundCall && this.state.inboundCall !== this.state.currentCall) {
                    this.state.inboundCall.removeListener('stateChanged', this.inboundCallStateChanged);
                    this.state.inboundCall.terminate();
                }

                this.setState({
                    registrationState: null,
                    showIncomingModal: false,
                    currentCall: null,
                    inboundCall: null,
                    localMedia: null,
                    generatedVideoTrack: false
                });
                this.audioManager.current.destroy();
                break;
            default:
                if (this.state.account === null) {
                    if (this.state.accountId !== '') {
                        this.setState({ loading: 'Connecting...' });
                    }
                } else {
                    if (!this.wasConnected) break;

                    if (!this.state.showRedialScreen) {
                        const reconnect = () => {
                            this._notificationCenter.toggleConnectionLostNotification(true, this.connectionNotification);
                            this.state.connection.reconnect();
                        };
                        if (this.connectionNotification === null) {
                            this.connectionNotification = this._notificationCenter.postConnectionLost(reconnect);
                        } else {
                            this._notificationCenter.toggleConnectionLostNotification(false, this.connectionNotification, reconnect);
                        }
                    }
                }
                break;
        }
    }

    notificationCenter() {
        return this._notificationCenter;
    }

    onConfigReady() {
        if (this.state.accountId && this.state.connection === null) {
            this.connect();
            setTimeout(() => {
                if (this.shouldUseHashRouting && this.state.connection.state !== 'ready') {
                    messageStorage.initialize(this.state.accountId, storage.instance(), this.shouldUseHashRouting);
                    keyStorage.initialize(this.state.accountId, storage.instance(), this.shouldUseHashRouting);
                    cacheStorage.initialize(this.state.accountId, storage.instance(), this.shouldUseHashRouting);
                    addressbookStorage.initialize(this.state.accountId, storage.instance(), this.shouldUseHashRouting);

                    let privateKey, publicKey = '';

                    const options = {
                        account: this.state.accountId,
                        password: this.state.password,
                        displayName: this.state.displayName,
                        ha1: true
                    };
                    const account = new sylkrtc.Account(options, this.state.connection)
                    this.setState({ enableMessaging: true, loading: null, account: account });

                    storage.get(`pgpKeys-${this.state.accountId}`).then(pgpKeys => {
                        if (pgpKeys) {
                            privateKey = pgpKeys.privateKey;
                            publicKey = pgpKeys.publicKey;
                            this.enableEncryption(publicKey, privateKey, true);
                        }
                    });
                    addressbookStorage.get('addressbook').then((addressbook) => {
                        if (addressbook) {
                            this.state.connection.addressbook.load(this.state.accountId, addressbook);
                        }
                    });
                    this.router.current.navigate('/ready')
                }
            }, 2000);
        }
    }

    retransmitMessages() {
        let num = this.retransmittedMessages.length;
        if (num !== 0) {
            this.setState({ messagesLoading: true });
        }
        for (let message of this.retransmittedMessages.reverse()) {
            if (message.state === 'pending' || message.state === 'failed') {
                if (!this.state.oldMessages[message.receiver]) {
                    DEBUG('Skipping retransmit, conversation removed: %o', message.receiver);
                    continue;
                }
                DEBUG('Try to remove: %o', message.id);
                messageStorage.removeMessage(message).then(() => {
                    DEBUG('Message removed: %o', message.id);
                });
                DEBUG('Retransmitting: %o', message);
                let messagesLoading = true;
                let newMessage = this.state.account.sendMessage(message.receiver, message.content, message.contentType, { timestamp: message.timestamp }, () => {
                    const messagesCopy = cloneDeep(this.state.oldMessages)
                    const contact = message.receiver;
                    const newMessages = []
                    if (messagesCopy[contact]) {
                        for (let i = 0; i < messagesCopy[contact].length; i++) {
                            if (messagesCopy[contact][i].id !== message.id) {
                                newMessages.push(messagesCopy[contact][i]);
                            }
                        }
                        messagesCopy[contact] = newMessages;
                        num--;
                        if (num === 0) {
                            messagesLoading = false;
                        }
                        this.setState({ oldMessages: messagesCopy, messagesLoading: messagesLoading });
                    }
                });
            }
        }
    }

    enableEncryption(publicKey, privateKey, addKeys) {
        if (addKeys) {
            this.state.account.addPGPKeys({ publicKey, privateKey });
        }
        this.listenForPublicKeys();
        this.enableMessaging();
        this.loadMessages();
    }

    registrationStateChanged(oldState, newState, data) {
        DEBUG('Registration state changed! ' + newState);
        this.setState({ registrationState: newState });
        const path = this.router.current.getPath();
        if (newState === 'failed') {
            if (path === '/login') {
                let reason = data.reason;
                if (reason.match(/904/) || reason.match(/401/) || reason.match(/408/)) {
                    // Sofia SIP: WAT
                    reason = 'Wrong account or password';
                } else {
                    reason = 'Connection failed';
                }
                this.setState({
                    loading: null,
                    status: {
                        msg: 'Sign In failed: ' + reason,
                        level: 'danger'
                    }
                });
            } else {
                setTimeout(() => {
                    this.state.account.register();
                }, 5000);
            }
        } else if (newState === 'registered') {
            if (path === '/login') {
                this.setState({ loading: null });
            }
            messageStorage.initialize(this.state.accountId, storage.instance(), this.shouldUseHashRouting);
            keyStorage.initialize(this.state.accountId, storage.instance(), this.shouldUseHashRouting);
            zrtpStorage.initialize(this.state.accountId, storage.instance(), this.shouldUseHashRouting);
            cacheStorage.initialize(this.state.accountId, storage.instance(), this.shouldUseHashRouting);
            addressbookStorage.initialize(this.state.accountId, storage.instance(), this.shouldUseHashRouting);

            storage.get(`zrtpDeviceId-${this.state.accountId}`).then(key => {
                if (key) {
                    this.state.account.loadDeviceId(key);
                } else {
                    return Promise.reject();
                }
            }).catch(() => {
                    const id = this.state.account.generateDeviceId();
                    storage.set(`zrtpDeviceId-${this.state.accountId}`, id);
                })

            zrtpStorage.getAll().then(map => {
                const entries = [];

                for (const [key, entry] of Object.entries(map)) {
                    if (!entry?.rs1 || entry.rs1.length !== 32) {
                        DEBUG('Invalid ZRTP RS1:', key, entry);
                        continue;
                    }

                    // Keys are either "uri:deviceId" (current scheme) or a bare "uri"
                    // (legacy single-slot entries from before per-device storage).
                    const lastColon = key.lastIndexOf(':');
                    const uri      = lastColon === -1 ? key : key.slice(0, lastColon);
                    const deviceId = lastColon === -1 ? null : key.slice(lastColon + 1);

                    entries.push({ uri, deviceId, rs1: entry.rs1 });
                }

                this.state.account.loadRs1(entries);
            });
            const encryptionMode = this.preferencesRef.current?.getEncryptionMode();

            this.state.account.encryptionMode = encryptionMode;
            let { privateKey, publicKey, revocationCertificate } = '';

            if (this.state.enableMessaging) {
                DEBUG('Trying to re-enable messaging');
                this.enableMessaging(true);
            }
            storage.get(`pgpKeys-${this.state.accountId}`).then(pgpKeys => {
                if (pgpKeys) {
                    privateKey = pgpKeys.privateKey;
                    publicKey = pgpKeys.publicKey;
                } else {
                    return Promise.reject();
                }
                this.state.account.checkIfKeyExists((fetchedPublicKey) => {
                    fetchedPublicKey = fetchedPublicKey !== null ? fetchedPublicKey.trim() : null;
                    sylkrtc.utils.comparePGPKeys(fetchedPublicKey, publicKey)
                        .then(match => {
                            if (match) {
                                // Our key and the key on the server match
                                DEBUG('Our key and the key on the server match');
                                this.enableEncryption(publicKey, privateKey, true);
                            } else {
                                if (fetchedPublicKey == null) {
                                    // We have a key, but the server has not
                                    DEBUG('We have a key, but the server has not');
                                    this.setState({ loading: null, transmitKeys: true })
                                    this.enableEncryption(publicKey, privateKey, true);
                                } else {
                                    // We have a key, but the server has a different key
                                    DEBUG('We have a key, but the server has a different key');
                                    this.setState({ showEncryptionModal: true, export: false });
                                }
                            }
                        })
                        .catch(() => {
                            // Handle errors (e.g., failed comparison)
                            this.setState({ showEncryptionModal: true, export: false });
                        });
                });
            }).catch(() => {
                DEBUG('No keys found in storage');
                this.state.account.checkIfKeyExists((publicKey) => {
                    if (publicKey === null) {
                        // There is no key on the server and we have none
                        if (this.state.mode !== MODE_PRIVATE) {
                            this.setState({ loading: 'Generating keys for PGP encryption' })
                            setImmediate(() => {
                                this.state.account.generatePGPKeys((result) => {
                                    storage.set(`pgpKeys-${this.state.accountId}`, result);
                                    this.setState({ loading: null, transmitKeys: true });
                                    this.enableEncryption(result.publicKey, result.privateKey, false);
                                });
                            });
                        } else {
                            // messaging in private mode without encryption
                            this.setState({ loading: null });
                            this.enableMessaging();
                            this.loadMessages();
                        }
                    } else {
                        // There is a key on the server and we have none
                        DEBUG('There is a key on the server and we have none');
                        this.setState({ showNewDeviceModal: true });
                    }
                });
            })
            if (path === '/login') {
                this.router.current.navigate('/ready');
                return;
            }
        } else {
            this.setState({ status: null });
        }
    }

    callStateChanged(oldState, newState, data) {
        DEBUG(`Call state changed! ${oldState} -> ${newState}`);

        switch (newState) {
            case 'progress':
                this.audioPlayerOutbound.current.play(true);
                break;
            case 'accepted':
                this.audioPlayerOutbound.current.stop();
            case 'established':
                this.audioPlayerOutbound.current.stop();
                this.audioPlayerInbound.current.stop();
                break;
            case 'terminated':
                this.audioPlayerOutbound.current.stop();
                this.audioPlayerInbound.current.stop();
                const rejoin = this.rejoinConference;
                this.rejoinConference = null;
                if (!rejoin) {
                    this.audioPlayerHangup.current.play();
                }

                let callSuccesfull = false;
                let reason = data.reason;
                if (!reason || reason.match(/200/) || reason.match(/^Hung up by/i)) {
                    reason = 'Hangup';
                    callSuccesfull = true;
                } else if (reason.match(/403/)) {
                    reason = 'Forbidden';
                } else if (reason.match(/404/)) {
                    reason = 'User not found';
                } else if (reason.match(/408/)) {
                    reason = 'Timeout';
                } else if (reason.match(/480/)) {
                    reason = 'User not online';
                } else if (reason.match(/486/) || reason.match(/60[036]/)) {
                    reason = 'Busy';
                } else if (reason.match(/487/)) {
                    reason = 'Cancelled';
                } else if (reason.match(/488/)) {
                    reason = 'Unacceptable media';
                } else if (reason.match(/5\d\d/)) {
                    reason = 'Server failure';
                } else if (reason.match(/904/)) {
                    // Sofia SIP: WAT
                    reason = 'Bad account or password';
                } else {
                    reason = 'Connection failed';
                }
                if (!rejoin) {
                    this._notificationCenter.postSystemNotification('Call Terminated', { body: reason, timeout: callSuccesfull ? 5 : 10 });
                }
                let resetTargetUri = callSuccesfull || config.useServerCallHistory;
                let failureReason = null;
                if (this.state.mode === MODE_GUEST_CALL || this.state.mode === MODE_GUEST_CONFERENCE) {
                    if (callSuccesfull === false) {
                        resetTargetUri = false;
                        failureReason = reason;
                    }
                    this.entryPath = '/ready';
                }
                this.setState({
                    currentCall: null,
                    targetUri: resetTargetUri ? '' : this.state.targetUri,
                    showIncomingModal: false,
                    inboundCall: null,
                    localMedia: null,
                    generatedVideoTrack: false,
                    previousTargetUri: this.state.targetUri,
                    failureReason: failureReason
                });
                this.savedConferenceState = null;
                // A pending screen-share prompt dies with the call it
                // belongs to; there is no longer anything to answer on.
                if (this.state.screenShareRequestModal.show) {
                    this.closeScreenShareRequestModal();
                }
                this.audioManager.current.destroy();
                this.setFocusEvents(false);
                this.participantsToInvite = null;
                if (rejoin) {
                    this.startConference(rejoin.targetUri, rejoin.options);
                } else {
                    this.router.current.navigate(this.entryPath);
                }
                break;
            default:
                break;
        }
    }

    inboundCallStateChanged(oldState, newState, data) {
        DEBUG('Inbound Call state changed! ' + newState);
        if (newState === 'terminated') {
            this.setState({ inboundCall: null, showIncomingModal: false });
            this.setFocusEvents(false);
        }
    }

    connect() {
        const connection = sylkrtc.createConnection({
            server: config.wsServer,
            userAgent: {
                name: this.originAgent,
                version: 'PACKAGE_VERSION'
            }
        });
        connection.on('stateChanged', this.connectionStateChanged);
        this.setState({ connection: connection });
    }

    handleCallByUri(displayName, targetUri) {
        const accountId = `${utils.generateUniqueId()}@${config.defaultGuestDomain}`;
        this.setState({
            accountId: accountId,
            password: '',
            displayName: displayName,
            mode: MODE_GUEST_CALL,
            targetUri: utils.normalizeUri(targetUri, config.defaultDomain),
            loading: 'Connecting...'
        });

        if (this.state.connection === null) {
            this.connect();
        } else {
            DEBUG('Connection Present, try to register');
            this.processRegistration(accountId, '', displayName);
        }
    }

    handleConferenceByUri(displayName, targetUri, extraOptions = {}) {
        const accountId = `${utils.generateUniqueId()}@${config.defaultGuestDomain}`;
        const mediaConstraints = extraOptions.mediaConstraints || { audio: true, video: true };
        const lowBandwidth = extraOptions.lowBandwidth || false;
        this.setState({
            accountId: accountId,
            password: '',
            displayName: displayName,
            mode: MODE_GUEST_CONFERENCE,
            targetUri: targetUri,
            loading: 'Connecting...',
            lowBandwidth: lowBandwidth,
            preferredGuestMedia: mediaConstraints
        });

        if (this.state.connection === null) {
            this.connect();
        } else {
            DEBUG('Connection Present, try to register');
            this.processRegistration(accountId, '', displayName);
        }
    }

    handleRetry() {
        const accountId = `${utils.generateUniqueId()}@${config.defaultGuestDomain}`;
        this.isRetry = true;
        this.setState({
            accountId: accountId,
            password: '',
            loading: 'Connecting...',
            targetUri: this.state.targetUri || this.state.previousTargetUri
        });

        if (this.state.connection === null) {
            this.connect();
        } else {
            DEBUG('Connection Present, try to register');
            this.processRegistration(accountId, '', this.state.displayName);
        }
    }

    claimAccount(accountId) {
        if (!navigator.locks) {
            DEBUG('[tabs] Web Locks not available, skipping check for %s', accountId);
            return Promise.resolve(true);
        }
        if (this.claimedAccount === accountId) {
            DEBUG('[tabs] %s already claimed by this tab', accountId);
            return Promise.resolve(true);
        }
        DEBUG('[tabs] Trying to claim %s', accountId);

        return new Promise((resolve) => {
            navigator.locks.request(`sylk-account-${accountId}`, { ifAvailable: true }, (lock) => {
                if (!lock) {
                    DEBUG('[tabs] %s is in use by another tab', accountId);
                    resolve(false);
                    return;
                }
                if (this.releaseAccount) {
                    DEBUG('[tabs] Releasing previous account %s', this.claimedAccount);
                    this.releaseAccount();
                }
                DEBUG('[tabs] Claimed %s', accountId);
                this.claimedAccount = accountId;
                resolve(true);

                return new Promise((release) => {
                    this.releaseAccount = () => {
                        DEBUG('[tabs] Released %s', accountId);
                        this.claimedAccount = null;
                        this.releaseAccount = null;
                        release();
                    };
                });
            }).catch((error) => {
                    DEBUG('[tabs] Lock request failed for %s: %o', accountId, error);
                    resolve(true);
                });
        });
    }

    async handleRegistration(accountId, password, remember) {
        if (!await this.claimAccount(accountId)) {
            DEBUG('[tabs] Sign in blocked for %s', accountId);
            this.setState({
                loading: null,
                status: { msg: 'Sign In failed: account active in another tab', level: 'warning' }
            });
            return;
        }

        // Needed for ready event in connection
        remember = this.shouldUseHashRouting ? true : remember;
        let domain = accountId.split('@')[1];
        const reconnect = domain !== this.state.domain;

        this.setState({
            accountId: accountId,
            password: password,
            mode: remember ? MODE_NORMAL : MODE_PRIVATE,
            loading: 'Connecting...',
            domain: domain
        });

        if (reconnect && this.state.connection !== null) {
            DEBUG('Connection Present, domain changed, reconnecting');
            this.state.connection.off('stateChanged', this.connectionStateChanged);
            this.state.connection.close();
            this.setState({ connection: null });
        } else if (this.state.connection !== null) {
            DEBUG('Connection Present, same domain, try to register');
            this.processRegistration(accountId, password, '');
            return;
        }
        // connect() will be called by onConfigReady once config is fetched for the new domain
    }


    processRegistration(accountId, password, displayName) {
        let pendingFailedMessages = [];
        this.retransmittedMessages = [];
        let oldMessages = {};
        if (this.state.account !== null) {
            DEBUG('We already have an account, removing it');
            this.messagesSynced = false;
            this.addressbookReady = false;
            this.addingContacts.clear();

            // Preserve messages from account
            if (accountId === this.state.accountId) {
                oldMessages = cloneDeep(this.state.oldMessages);
                const messages = this.state.account.messages;
                let index = 0;
                for (let message of messages.reverse()) {
                    if (sylkLocationSharing.isLocationSharing(message.contentType)) continue;
                    if (message.state === 'pending' || message.state === 'failed') {
                        if (!this.state.oldMessages[message.receiver]) {
                            DEBUG('Skipping retransmit, conversation removed: %o', message.receiver);
                            continue;
                        }
                        index = index + 1;
                        pendingFailedMessages.push(message);
                    } else {
                        break;
                    }
                }
                this.retransmittedMessages = pendingFailedMessages;
                let counter = 0;
                for (let message of this.state.account.messages) {
                    if (sylkLocationSharing.isLocationSharing(message.contentType)) continue;
                    const senderUri = message.sender.uri;
                    const receiver = message.receiver;
                    let key = receiver;
                    if (message.state === 'received') {
                        key = senderUri;
                    }
                    if (!oldMessages[key]) {
                        oldMessages[key] = [];
                    }
                    if (!oldMessages[key].find(loadedMessage => loadedMessage.id === message.id)) {
                        oldMessages[key].push(message);
                        counter += 1;
                    }
                };
                DEBUG('Old messages to save: %s', counter);
                DEBUG('Messages to send again: %s', pendingFailedMessages.length);
            }
            try {
                this.state.connection.removeAccount(this.state.account,
                    (error) => {
                        if (error) {
                            DEBUG(error);
                        }
                        this.setState({ account: null, registrationState: null });
                    }
                );
            }
            catch (error) {
                this.setState({ registrationState: null });
            }
            this.setState({ serverHistory: [] });
            this.getServerHistory();
        }

        const options = {
            account: accountId,
            password: password,
            displayName: displayName,
            ha1: true,
            handleCallMessages: true
        };

        if (accountId.indexOf('@') !== -1) {
            const [usename, domain] = accountId.split('@');
            if (config.nonSipDomains.indexOf(domain) !== -1) {
                options.ha1 = false;
            }
        }

        try {
            const account = this.state.connection.addAccount(options, (error, account) => {
                if (!error) {
                    account.on('outgoingCall', this.outgoingCall);
                    account.on('conferenceCall', this.outgoingCall);
                    if (this.state.resumeCall === true) {
                        this.resumeCall();
                        this.setState({ resumeCall: false });
                    }
                    switch (this.state.mode) {
                        case MODE_PRIVATE:
                        case MODE_NORMAL:
                            account.on('registrationStateChanged', this.registrationStateChanged);
                            account.on('incomingCall', this.incomingCall);
                            account.on('missedCall', this.missedCall);
                            account.on('conferenceInvite', this.conferenceInvite);

                            // Messaging handlers
                            account.on('processingFetchedMessages', (progress) => {
                                const newState = {};
                                if (!this.state.messagesLoading) {
                                    newState.messagesLoading = true;
                                }
                                if (progress) {
                                    newState.messagesLoadingProgress = progress;
                                }
                                this.setState(newState);
                            });
                            account.on('outgoingMessage', this.outgoingMessage);
                            this.setState({ account: account, oldMessages: oldMessages });
                            this.state.account.register();
                            if (this.state.mode !== MODE_PRIVATE) {
                                if (this.shouldUseHashRouting) {
                                    storage.set('account', { accountId: this.state.accountId, password: this.state.password });
                                } else {
                                    storage.get('account').then((account) => {
                                        if (account && account.accountId !== this.state.accountId) {
                                            history.clear().then(() => {
                                                this.setState({ history: [] });
                                            });
                                        }
                                    });
                                    storage.set('account', { accountId: this.state.accountId, password: '' });
                                }
                            } else {
                                // Wipe storage if private login
                                storage.remove('account');
                                history.clear().then(() => {
                                    this.setState({ history: [] });
                                });
                            }
                            break;
                        case MODE_GUEST_CALL:
                            this.setState({ account: account, loading: null, registrationState: 'registered' });
                            DEBUG(`${accountId} (guest) signed in`);
                            // Start the call immediately, this is call started with "Call by URI"
                            this.startGuestCall(this.state.targetUri, { audio: true, video: true });
                            break;
                        case MODE_GUEST_CONFERENCE:
                            this.setState({ account: account, loading: null, registrationState: 'registered' });
                            DEBUG(`${accountId} (conference guest) signed in`);
                            // Start the call immediately, this is call started with "Conference by URI"
                            this.startGuestConference(this.state.targetUri);
                            break;
                        default:
                            DEBUG(`Unknown mode: ${this.state.mode}`);
                            break;
                    }
                } else {
                    DEBUG('Add account error: ' + error);
                    this.setState({ loading: null, status: { msg: error.message, level: 'danger' } });
                }
            });
        } catch (error) {
            DEBUG('Add account error: ' + error);
        }
    }

    getLocalScreen(source, sourceInfo) {
        // Everything below is against this call, not this.state.currentCall: the
        // media request can resolve after the user hung up and started another
        // call, and the screen must not land on that one.
        const call = this.state.currentCall;
        if (!call) {
            DEBUG('No current call to share a screen with');
            return;
        }
        // Remember WHAT is being shared: the remote-pointer overlay has to be
        // drawn on the shared display, and cannot be placed at all for an
        // application window (desktopCapturer gives no window geometry).
        const sharedIsDisplay = utils.isDisplaySource(sourceInfo);
        call._sharedDisplayId = sharedIsDisplay ? (sourceInfo.display_id || null) : null;
        call._sharedIsWindow = !!sourceInfo && !sharedIsDisplay;
        // Tell the library whether this particular share can be pointed at.
        // On Wayland the source is chosen in the system picker, so the app
        // does not know which display is shared and cannot place the overlay.
        if (typeof call.setScreenSharePointable === 'function') {
            call.setScreenSharePointable(isWayland ? false : guideMarker.supportedForShare(call));
        }

        let screenConstraints = {
            video: {
                mozMediaSource: 'window',
                mediaSource: 'window'
            }
        };

        // Electron on X11, macOS and Windows: our own picker chose the source.
        // On Wayland nothing is built here; getDisplayMedia is used below.
        if (this.shouldUseHashRouting && !isWayland) {
            screenConstraints = {
                audio: false,
                video: {
                    mandatory: {
                        chromeMediaSource: 'desktop',
                        chromeMediaSourceId: source
                    }
                }
            };
            DEBUG('This is electron, modifying constraints %o', screenConstraints);
            this.toggleScreenSharingModal();
        }

        const useDisplayMedia = !this.shouldUseHashRouting || isWayland;

        if (useDisplayMedia && navigator.getDisplayMedia) {
            navigator.getDisplayMedia({
                video: true
            }).then(screenStream => {
                const track = screenStream.getVideoTracks()[0];
                setTimeout(call.startScreensharing(track), 100);
                this.watchScreenTrack(call, track);
            }).catch((error) => {
                DEBUG('Error getting screen %o', error);
            });
        } else if (useDisplayMedia && navigator.mediaDevices.getDisplayMedia) {
            navigator.mediaDevices.getDisplayMedia({
                video: true
            }).then(screenStream => {
                const track = screenStream.getVideoTracks()[0];
                setTimeout(call.startScreensharing(track), 100);
                if (isWayland) {
                    // Same as the other Electron path: get out of the way of the shared screen
                    window.require('electron').ipcRenderer.send('minimize');
                }
                this.watchScreenTrack(call, track);
            }).catch((error) => {
                DEBUG('Error getting screen %o', error);
            });
        } else {
            DEBUG('Modern Screensharing API not available using getUserMedia');
            navigator.mediaDevices.getUserMedia(screenConstraints)
                .then((screenStream) => {
                    setTimeout(call.startScreensharing(screenStream.getVideoTracks()[0]), 100);
                    if (this.shouldUseHashRouting) {
                        const ipcRenderer = window.require('electron').ipcRenderer;
                        ipcRenderer.send('minimize');
                    }
                    screenStream.getVideoTracks()[0].addEventListener('ended', (ev) => {
                        DEBUG('Screensharing stream ended by user action');
                        this.switchScreensharing();
                    });
                }).catch((error) => {
                    DEBUG('Error getting screen %o', error);
                });
        }
    }

    getLocalMediaGuestWrapper(mediaConstraints = { audio: true, video: true }, nextRoute = null) {    // eslint-disable-line space-infix-ops
        this.setState({ mode: MODE_GUEST_CONFERENCE });
        setImmediate(() => this.getLocalMedia(mediaConstraints, nextRoute));
    }

    getLocalMedia(mediaConstraints = { audio: true, video: true }, nextRoute = null) {    // eslint-disable-line space-infix-ops
        DEBUG('getLocalMedia(), mediaConstraints=%o', mediaConstraints);
        const constraints = Object.assign({}, mediaConstraints);
        const preferences = this.preferencesRef.current?.getPreferences() || {};
        const stereo = Boolean(constraints.stereo) && Boolean(preferences.enableStereo);
        delete constraints.stereo;
        delete constraints.stereo;
        if (stereo && constraints.audio !== false) {
            constraints.audio = utils.stereoAudioConstraints(constraints.audio);
        }
        this.setState({ callStereo: stereo });
        const isSafari = navigator.vendor && navigator.vendor.indexOf('Apple') > -1 &&
            navigator.userAgent &&
            navigator.userAgent.indexOf('CriOS') == -1 &&
            navigator.userAgent.indexOf('FxiOS') == -1;

        if (constraints.video === true) {
            if ((nextRoute === '/conference' || this.state.mode === MODE_GUEST_CONFERENCE) && navigator.userAgent.indexOf('Firefox') > 0) {
                constraints.video = {
                    'width': {
                        'ideal': 640
                    },
                    'height': {
                        'ideal': 480
                    }
                };

                // TODO: remove this, workaround so at least safari works wehn joining a video conference
            // } else if ((nextRoute === '/conference' || this.state.mode === MODE_GUEST_CONFERENCE) && isSafari) {
            //     constraints.video = false;
            } else {
                // ask for 720p video
                constraints.video = {
                    'width': {
                        'ideal': 1280
                    },
                    'height': {
                        'ideal': 720
                    }
                };
            }
        }

        DEBUG('getLocalMedia(), (modified) mediaConstraints=%o', constraints);

        this.loadScreenTimer = setTimeout(() => {
            this.setState({ loading: 'Please allow access to your media devices' });
        }, 750);


        navigator.mediaDevices.enumerateDevices()
            .then((devices) => {
                const preferences = this.preferencesRef.current?.getPreferences() || {};

                if ('video' in constraints && constraints.video !== false
                    && preferences.videoInputDeviceId && preferences.videoInputDeviceId !== 'default') {
                    const match = devices.find((device) => device.kind === 'videoinput' && device.deviceId === preferences.videoInputDeviceId);
                    if (match) {
                        constraints.video.deviceId = {
                            exact: match.deviceId
                        };
                    }
                }

                if (constraints.audio !== false
                    && preferences.audioInputDeviceId && preferences.audioInputDeviceId !== 'default') {
                    const match = devices.find((device) => device.kind === 'audioinput' && device.deviceId === preferences.audioInputDeviceId);
                    if (match) {
                        constraints.audio = {
                             ...(typeof constraints.audio === 'object' ? constraints.audio : {}),
                            deviceId: {
                                exact: match.deviceId
                            }
                        };
                    }
                }
            })
            .catch((error) => {
                DEBUG('Device enumeration failed: %o', error);
            })
            .then(() => {
                return navigator.mediaDevices.getUserMedia(constraints)
            })
            .then((localStream) => {
                clearTimeout(this.loadScreenTimer);
                this.setState({ status: null, loading: null, localMedia: localStream });

                if (nextRoute !== null) {
                    this.router.current.navigate(nextRoute);
                }
            })
            .catch((error) => {
                DEBUG('Access failed, trying audio only: %o', error);
                navigator.mediaDevices.getUserMedia({
                    audio: stereo ? constraints.audio : true,
                    video: false
                })
                    .then((localStream) => {
                        clearTimeout(this.loadScreenTimer);

                        if (nextRoute != '/preview') {
                            DEBUG('Audio only media, but video was requested, creating generated video track');
                            const generatedVideoTrack = utils.generateVideoTrack(localStream);
                            localStream.addTrack(generatedVideoTrack);
                        }

                        this.setState({ status: null, loading: null, localMedia: localStream, generatedVideoTrack: true });
                        if (nextRoute !== null) {
                            this.router.current.navigate(nextRoute);
                        }
                    })
                    .catch((error) => {
                        DEBUG('Access to local media failed: %o', error);
                        clearTimeout(this.loadScreenTimer);
                        this._notificationCenter.postSystemNotification("Can't access camera or microphone", { timeout: 10 });
                        this.setState({
                            loading: null
                        });
                    });
            });
    }

    contactStereo(targetUri) {
        const preferences = this.preferencesRef.current?.getPreferences() || {};
        return Boolean(preferences.enableStereo) && Boolean(this.addressbookRef.current?.wantsStereo(targetUri));
    }

    startCall(targetUri, options) {
        options = Object.assign({ audio: true, video: true }, options);
        if (options.stereo === undefined) {
            options.stereo = this.contactStereo(targetUri);
        }
        this.setState({ targetUri: targetUri });
        this.addCallHistoryEntry(targetUri);
        this.getLocalMedia(options, '/call');
    }

    startChatCall(targetUri, options) {
        options = Object.assign({ audio: true, video: true }, options);
        if (options.stereo === undefined) {
            options.stereo = this.contactStereo(targetUri);
        }
        if (options.video) {
            this.showCall = false;
            this.startCall(targetUri, options)
            return;
        }
        this.showCall = true;
        this.setState({ targetUri: targetUri });
        this.addCallHistoryEntry(targetUri);
        this.getLocalMedia(options, null);
    }


    startGuestCall(targetUri, options) {
        this.setState({ targetUri: targetUri });
        if (this.isRetry) {
            this.getLocalMedia({ audio: true, video: true }, `/call/${targetUri}`);
            this.isRetry = false;
        } else {
            // this.getLocalMedia(Object.assign({audio: true, video: true}, options));
        }
    }

    switchScreensharing() {
        if (!this.state.currentCall.sharingScreen) {
            if (this.shouldUseHashRouting && !isWayland) {
                this.toggleScreenSharingModal();
            } else {
                this.getLocalScreen();
            }
        } else {
            this.state.currentCall.stopScreensharing();
        }
    }

    watchScreenTrack(call, track) {
        if (!track) {
            return;
        }
        let handled = false;
        track.addEventListener('ended', () => {
            if (handled) {
                return;
            }
            handled = true;
            DEBUG('Screensharing track ended outside the app (system indicator, browser bar or source gone)');
            if (this.state.currentCall === call && call.sharingScreen) {
                call.stopScreensharing();
                this.forceUpdate();
            }
        });
        track.addEventListener('mute', () => DEBUG('Screensharing track muted (no frames from the source)'));
        track.addEventListener('unmute', () => DEBUG('Screensharing track unmuted'));
    }

    toggleScreenSharingModal() {
        this.setState({
            showScreenSharingModal: !this.state.showScreenSharingModal
        });
    }

    // ===== Screen-share request handshake (receiver side) =====
    //
    // The peer pressed "Request screen". sylkrtc decodes the request --
    // dropping stale and duplicate ones on the way -- and lands us here as
    // 'screenShareRequest'; we prompt, and answer with
    // call.acceptScreenShareRequest() / rejectScreenShareRequest().
    // Accepting runs the ordinary switchScreensharing() path: the source
    // picker (Electron) or the browser's capture prompt still runs,
    // deliberately, because the modal is consent to be *asked* and the
    // picker is consent to capture.
    //
    // The peer's control is gated on the 'screen-request' token we
    // advertise in CallCapabilities.myCallCapabilities(), so the two must
    // ship together -- advertising the token without this handler is what
    // produces a button that does nothing.

    /** Can this call carry a screen at all? startScreensharing replaces
     *  the outgoing video track, so an audio-only call has no sender to
     *  put a screen on. Reject rather than prompt for something we could
     *  not deliver. */
    callCanShareScreen(call) {
        if (!call || typeof call.getLocalStreams !== 'function') {
            return false;
        }
        const stream = call.getLocalStreams()[0];
        return !!(stream && stream.getVideoTracks().length > 0);
    }

    screenShareRequested(call, request) {
        if (!call || !request || !request.id) {
            return;
        }
        if (!this.callCanShareScreen(call)) {
            DEBUG('Screen requested on a call with no video sender, rejecting');
            call.rejectScreenShareRequest(request.id);
            return;
        }
        // Already sharing on this call -- there is nothing to ask. Ack at
        // once so the requester's menu item leaves its pending state
        // instead of sitting on "Requesting screen..." for the full expiry,
        // and don't raise a modal over an in-progress share.
        if (call.sharingScreen) {
            call.acceptScreenShareRequest(request.id);
            return;
        }
        const fromUri = call.remoteIdentity && call.remoteIdentity.uri;
        const fromName = (call.remoteIdentity && call.remoteIdentity.displayName)
            || (this.state.contactCache.has(fromUri) ? this.state.contactCache.get(fromUri) : null);

        this.setState({
            screenShareRequestModal: {
                show: true,
                fromUri: fromUri || null,
                fromName: fromName || null,
                requestId: request.id,
                expiresAt: request.expiresAt,
                callId: call.id
            }
        });

        // Auto-dismiss at the request's own deadline. Silent -- no reply is
        // sent, so the requester's expiry timer clears its pending state at
        // the same moment.
        if (this.screenShareRequestExpiryTimer) {
            clearTimeout(this.screenShareRequestExpiryTimer);
        }
        this.screenShareRequestExpiryTimer = setTimeout(() => {
            this.screenShareRequestExpiryTimer = null;
            const modal = this.state.screenShareRequestModal;
            if (modal && modal.show && modal.requestId === request.id) {
                this.closeScreenShareRequestModal();
            }
        }, Math.max(0, request.expiresAt - Date.now()));
    }

    closeScreenShareRequestModal() {
        if (this.screenShareRequestExpiryTimer) {
            clearTimeout(this.screenShareRequestExpiryTimer);
            this.screenShareRequestExpiryTimer = null;
        }
        this.setState({
            screenShareRequestModal: {
                show: false,
                fromUri: null,
                fromName: null,
                requestId: null,
                expiresAt: null,
                callId: null
            }
        });
    }

    /** The call the prompt belongs to, or null if it is gone or the user
     *  has since moved on to a different one. */
    callForPendingScreenRequest() {
        const modal = this.state.screenShareRequestModal;
        if (!modal || !modal.requestId) {
            return null;
        }
        if (typeof modal.expiresAt === 'number' && modal.expiresAt <= Date.now()) {
            DEBUG('Screen request %s already expired, ignoring', modal.requestId);
            return null;
        }
        const call = this.state.currentCall;
        if (!call || call.id !== modal.callId) {
            DEBUG('Screen request %s no longer matches the current call', modal.requestId);
            return null;
        }
        return call;
    }

    acceptScreenShareRequest() {
        const modal = this.state.screenShareRequestModal;
        const call = this.callForPendingScreenRequest();
        if (!call) {
            return;
        }
        DEBUG('Accepted screen request %s from %s', modal.requestId,
            call.remoteIdentity && call.remoteIdentity.uri);
        call.acceptScreenShareRequest(modal.requestId);
        // Ordinary share path: Electron opens the source picker, the web
        // build goes straight to getDisplayMedia and the browser prompts.
        // The peer sees the share arrive as a normal 'start' signal once we
        // are through it.
        this.switchScreensharing();
    }

    declineScreenShareRequest() {
        const modal = this.state.screenShareRequestModal;
        const call = this.callForPendingScreenRequest();
        if (!call) {
            return;
        }
        DEBUG('Rejected screen request %s from %s', modal.requestId,
            call.remoteIdentity && call.remoteIdentity.uri);
        // Explicit reply so the requester's menu item drops out of its
        // pending state at once instead of waiting out the expiry.
        call.rejectScreenShareRequest(modal.requestId);
    }

    togglePreferencesModal() {
        this.setState({
            showPreferencesModal: !this.state.showPreferencesModal
        });
    }

    toggleShortcutsModal() {
        this.setState({
            showShortcutsModal: !this.state.showShortcutsModal
        });
    }

    toggleEncryptionModal() {
        this.setState({
            showEncryptionModal: !this.state.showEncryptionModal,
            export: this.state.showEncryptionModal && false
        });
    }

    toggleImportModal() {
        this.setState({
            showImportModal: !this.state.showImportModal
        });
    }

    toggleNewDeviceModal() {
        this.setState({
            showNewDeviceModal: !this.state.showNewDeviceModal
        });
    }

    toggleLogoutModal() {
        this.setState({
            showLogoutModal: !this.state.showLogoutModal
        });
    }

    toggleRedialScreen(resume = false) {
        let nextState = !this.state.showRedialScreen;
        this.setState({
            showRedialScreen: nextState,
            resumeCall: resume
        });
        if (this.state.connection.state !== 'ready' && nextState === false && (this.state.mode === MODE_NORMAL || this.state.mode === MODE_PRIVATE)) {
            const reconnect = () => {
                this._notificationCenter.toggleConnectionLostNotification(true, this.connectionNotification);
                this.state.connection.reconnect();
            };
            if (this.connectionNotification === null) {
                this.connectionNotification = this._notificationCenter.postConnectionLost(reconnect);
            }
        }
    }

    togglePropagateKeyPress() {
        this.setState({
            propagateKeyPress: !this.state.propagateKeyPress
        });
    }

    toggleChatInCall() {
        const path = this.router.current.getPath();
        const domain = this.state.currentCall && this.state.currentCall.remoteIdentity.uri.substring(this.state.currentCall.remoteIdentity.uri.indexOf('@') + 1) || '';
        if (path !== '/conference' && !domain.startsWith('guest') && this.lastMessageFocus === '') {
            this.lastMessageFocus = this.state.currentCall.remoteIdentity.uri;
        }
        this.showCall = true;
        this.router.current.navigate('/chat');
    }

    toggleChatInConference() {
        this.toggleChatInCall()
    }

    resumeCall() {
        if (this.state.targetUri.endsWith(`@${config.defaultConferenceDomain}`)) {
            this.showCall = false;
            this.startConference(this.state.targetUri, {
                mediaConstraints: { audio: true, video: this.resumeVideoCall },
                roomMedia: this.state.roomMedia,
                lowBandwidth: this.state.lowBandwidth,
                stereo: this.state.callStereo
            });
        } else {
            if (this.router.current.getPath() == '/chat') {
                this.startChatCall(this.state.targetUri, { audio: true, video: this.resumeVideoCall, stereo: this.state.callStereo });
            } else {
                this.startCall(this.state.targetUri, { audio: true, video: this.resumeVideoCall, stereo: this.state.callStereo });
            }
            this.resumeVideoCall = true;
        }
    }

    answerCall(options) {
        this.setState({ showIncomingModal: false });
        this.audioPlayerInbound.current.stop();
        this.audioManager.current.destroy();
        this.savedConferenceState = null;
        this.setFocusEvents(false);
        if (this.state.inboundCall !== this.state.currentCall) {
            // terminate current call to switch to incoming one
            this.state.inboundCall.removeListener('stateChanged', this.inboundCallStateChanged);
            this.state.currentCall.removeListener('stateChanged', this.callStateChanged);
            this.state.currentCall.terminate();
            this.setState({ currentCall: this.state.inboundCall, inboundCall: this.state.inboundCall, localMedia: null });
            this.state.inboundCall.on('stateChanged', this.callStateChanged);
        }
        options = Object.assign({ audio: true, video: true }, options);
        if (!options.video && this.router.current.getPath() == '/chat') {
            this.showCall = true;
            this.getLocalMedia(options);
            return;
        }
        this.showCall = false;
        this.getLocalMedia(options, '/call');
    }

    rejectCall() {
        this.setState({ showIncomingModal: false });
        this.state.inboundCall.terminate();
    }

    hangupCall() {
        this.audioManager.current.destroy();
        this.remoteAudio.current.srcObject = null;
        this.savedConferenceState = null;
        if (this.state.currentCall != null) {
            this.state.currentCall.terminate();
        } else {
            // We have no call but we still want to cancel
            if (this.state.localMedia != null) {
                sylkrtc.utils.closeMediaStream(this.state.localMedia);
            }
            this.router.current.navigate(this.entryPath);
        }
    }

    escalateToConference(participants) {
        this.state.currentCall.removeListener('stateChanged', this.callStateChanged);
        this.state.currentCall.terminate();
        this.router.current.navigate('/ready');
        this.setState({ currentCall: null, localMedia: null });
        this.participantsToInvite = participants;
        this.savedConferenceState = null;
        const uri = `${utils.generateRandomNumber()}@${config.defaultConferenceDomain}`;
        this.startConference(uri);
    }

    startConference(targetUri, extraOptions = {}) {
        const mediaConstraints = extraOptions.mediaConstraints || { audio: true, video: true };
        const roomMedia = extraOptions.roomMedia || { audio: true, video: true };
        const stereo = extraOptions.stereo !== undefined
            ? Boolean(extraOptions.stereo)
            : this.contactStereo(targetUri.toLowerCase());
        const lowBandwidth = extraOptions.lowBandwidth || false;
        this.setState({ targetUri: targetUri, roomMedia: roomMedia, lowBandwidth: lowBandwidth });
        DEBUG(extraOptions);
        let uri = '/conference';
        if (this.state.mode == MODE_GUEST_CONFERENCE) {
            uri = `/conference/${targetUri}`
        }
        this.getLocalMedia(Object.assign({}, mediaConstraints, { stereo }), uri);
    }

    switchConferenceStereo() {
        const call = this.state.currentCall;
        if (!call) {
            return;
        }
        const videoTrack = this.state.localMedia && this.state.localMedia.getVideoTracks()[0];
        const video = Boolean(videoTrack && videoTrack.readyState !== 'ended' && !this.state.generatedVideoTrack);

        this.rejoinConference = {
            targetUri: this.state.targetUri,
            options: {
                mediaConstraints: { audio: true, video: video },
                roomMedia: this.state.roomMedia,
                lowBandwidth: this.state.lowBandwidth,
                stereo: !this.state.callStereo
            }
        };
        this.hangupCall();
    }

    startGuestConference(targetUri) {
        this.setState({ targetUri: targetUri });
        if (this.isRetry) {
            this.getLocalMedia(this.state.preferredGuestMedia, `/conference/${targetUri}`);
            this.isRetry = false;
        } else {
            // this.getLocalMedia(this.state.preferredGuestMedia);
        }
    }

    toggleMute() {
        this.muteIncoming = !this.muteIncoming;
    }

    outgoingCall(call) {
        call.on('stateChanged', this.callStateChanged);
        this.attachCallSession(call);
        this.setState({ currentCall: call });
    }

    // In-dialog signalling for a 1-1 call. sylkrtc owns the wire: it
    // advertises our capabilities once the call is established and decodes
    // the peer's, and it runs the screen-share handshake. Two things are
    // left to us -- declaring WHICH capabilities this build honours, and
    // deciding what to do when the peer asks for our screen.
    //
    // Conference calls are skipped: a ConferenceCall is a room, not a peer,
    // and neither handshake means anything there.
    attachCallSession(call) {
        if (!call || typeof call.participants !== 'undefined') {
            return;
        }
        if (call._sylkSessionAttached) {
            return;
        }
        call._sylkSessionAttached = true;
        declareCallCapabilities(call);
        call.on('screenShareRequest', (request) => {
            this.screenShareRequested(call, request);
        });
    }

    incomingCall(call, mediaTypes) {
        DEBUG('New incoming call from %o with %o', call.remoteIdentity, mediaTypes);
        if (!mediaTypes.audio && !mediaTypes.video) {
            call.terminate();
            return;
        }
        call.mediaTypes = mediaTypes;
        if (call.remoteIdentity.uri.endsWith(`@${config.conference.sipBridge}`)) {
            DEBUG('Drop call from conference');
            call.terminate();
            return;
        }

        if (this.state.currentCall !== null) {
            // detect if we called ourselves
            if (this.state.currentCall.localIdentity.uri === call.remoteIdentity.uri) {
                DEBUG('Aborting call to myself');
                call.terminate();
                return;
            }
            this.attachCallSession(call);
            this.setState({ showIncomingModal: true, inboundCall: call });
            this.setFocusEvents(true);
            call.on('stateChanged', this.inboundCallStateChanged);
        } else {
            if (!this.muteIncoming) {
                this.audioPlayerInbound.current.play(true);
            }
            this.setFocusEvents(true);
            call.on('stateChanged', this.callStateChanged);
            this.attachCallSession(call);
            this.setState({ currentCall: call, inboundCall: call, showIncomingModal: true });
        }
        if (!this.shouldUseHashRouting) {
            this._notificationCenter.postSystemNotification('Incoming call', { body: `From ${call.remoteIdentity.displayName || call.remoteIdentity.uri}`, timeout: 15, silent: false });
        }
    }

    setFocusEvents(enabled) {
        if (this.shouldUseHashRouting) {
            if (enabled) {
                window.addEventListener('focus', this.hasFocus);
                window.addEventListener('blur', this.hasNoFocus);
                this.setState({ haveFocus: document.hasFocus() });
            } else {
                window.removeEventListener('focus', this.hasFocus);
                window.removeEventListener('blur', this.hasNoFocus);
            }
        }
    }

    hasFocus() {
        this.setState({ haveFocus: true });
    }

    hasNoFocus() {
        this.setState({ haveFocus: false });
    }

    callStereoChanged(stereo) {
        this.setState({ callStereo: stereo });
    }

    missedCall(data) {
        DEBUG('Missed call from ' + data.originator);
        this._notificationCenter.postSystemNotification('Missed call', { body: `From ${data.originator.displayName || data.originator.uri}`, timeout: 15, silent: false });
        if (this.state.currentCall !== null || !config.useServerCallHistory) {
            this._notificationCenter.postMissedCall(data.originator, () => {
                if (this.state.currentCall !== null) {
                    this.state.currentCall.removeListener('stateChanged', this.callStateChanged);
                    this.state.currentCall.terminate();
                    this.setState({ currentCall: null, missedTargetUri: data.originator.uri, showIncomingModal: false, localMedia: null });
                } else {
                    this.setState({ missedTargetUri: data.originator.uri });
                }
                this.router.current.navigate('/ready');
            });
        } else {
            this.getServerHistory();
        }
    }

    importKey(message) {
        let { privateKey, publicKey, revocationCertificate } = '';

        const regexp = /(?<publicKey>-----BEGIN PGP PUBLIC KEY BLOCK-----[^]*-----END PGP PUBLIC KEY BLOCK-----)[^]*(?<privateKey>-----BEGIN PGP PRIVATE KEY BLOCK-----[^]*-----END PGP PRIVATE KEY BLOCK-----)/gi;

        DEBUG(regexp)
        let match = regexp.exec(message.content);
        do {
            if (match === null) {
                return;
            }
            publicKey = match.groups.publicKey;
            privateKey = match.groups.privateKey;
            if (privateKey === '' || publicKey === '') {
                DEBUG('Import failed');
                return;
            }
        } while ((match = regexp.exec(message.content)) !== null);

        storage.get(`pgpKeys-${this.state.accountId}`).then(storedKeys => {
            if (storedKeys && publicKey === storedKeys.publicKey) {
                DEBUG('Imported key(s) are the same, skipping');
                return;
            }
            if (this.state.mode !== MODE_PRIVATE) {
                storage.set(`pgpKeys-${this.state.accountId}`, { publicKey, privateKey });
            }
            this.state.account.addPGPKeys({ publicKey, privateKey });

            this.listenForPublicKeys();
            this.setState({ showEncryptionModal: false, export: false });
            this.enableMessaging();
            this.loadMessages();
        });
    }

    useExistingKey(password) {
        storage.get(`pgpKeys-${this.state.accountId}`).then(pgpKeys => {
            if (pgpKeys !== null && pgpKeys.publicKey && pgpKeys.privateKey) {
                this.state.account.addPGPKeys(pgpKeys);
                this.state.account.exportPrivateKey(password);

                this.setState({ transmitKeys: true });
                this.listenForPublicKeys();
                this.enableMessaging();
                this.loadMessages();
            }
        });
    }

    publicKeyAdded(key) {
        keyStorage.add(key);
    }

    listenForPublicKeys() {
        keyStorage.getAll().then(keys =>
            this.state.account.pgp.addPublicPGPKeys(keys)
        );
        this.state.account.pgp.removeListener('publicKeyAdded', this.publicKeyAdded);
        this.state.account.pgp.on('publicKeyAdded', this.publicKeyAdded);
    }

    enableMessaging(reenable = false) {
        if (!this.state.enableMessaging || reenable) {
            DEBUG('Enable message events');
            this.setState({ enableMessaging: true });

            const account = this.state.account;
            [
                'incomingMessage',
                'sendingMessage',
                'sendingDispositionNotification',
                'messageStateChanged',
                'syncConversations',
                'readConversation',
                'removeConversation',
                'removeMessage'
            ].forEach((event) => {
                    account.removeListener(event, this[event]);
                    account.on(event, this[event]);
                });
        }
    }

    onAddressbookReady() {
        this.addressbookReady = true;
        this.updateAddressbook();
    }

    updateAddressbook() {
        const book = this.addressbookRef.current;
        if (!book) return;
        if (!this.messagesSynced) return;
        if (!this.addressbookReady) return;

        for (const uri of Object.keys(this.state.oldMessages)) {
            if (book.addressbook.contacts.has(uri)) continue;
            if (this.addingContacts.has(uri)) continue;

            this.addingContacts.add(uri);

            const contact = book.lookup(uri);
            book.withReason('conversation-history', () => book.add(contact))
                .then(() => DEBUG('Message contact added to addressbook: %O', contact))
                .catch((err) => DEBUG('Message contact not added to adddressbook %O', contact, err))
                .finally(() => this.addingContacts.delete(uri));
        }
    }

    loadMessages() {
        this.setState({ messagesLoading: true })
        messageStorage.loadLastMessages().then((cache) => {
            this.setState({ oldMessages: cache })
            storage.get(`lastMessageId-${this.state.accountId}`).then(id =>
                this.state.account?.syncConversations(id, (error) => {
                    if (error) {
                        this.retransmitMessages();
                        this.messagesSynced = true;
                        this.setState(
                            { messagesLoading: false, messagesLoadingProgress: false },
                            () => this.updateAddressbook()
                        );
                    }
                })
            );
        });
    }

    _locationSharingNotifiable(message) {
        if (message.jsonError || !message.json) return false;
        const NOTIFY = new Set([
            'location_once', 'location_start', 'meeting_request', 'meeting_start',
            'location_request', 'meeting_accept'
        ]);
        return NOTIFY.has(message.json.action);
    }

    incomingMessage(message) {
        DEBUG('Incoming Message from: %s', message.sender.uri);
        if (this.retransmittedMessages.findIndex(m => message.id === m.id) !== -1) {
            DEBUG('Message was previously removed, not adding: %s', message.id);
            return;
        }

        if (message.contentType === 'text/pgp-public-key-imported') {
            if (this.state.showEncryptionModal) {
                this.toggleEncryptionModal();
                return;
            }
        }

        storage.set(`lastMessageId-${this.state.accountId}`, message.id);
        if (!utils.isStorable(message)) return;

        messageStorage.add(message);

        if (this.addressbookRef.current?.addressbook.contacts.has(message.sender.uri)) {
            const contacts = this.addressbookRef.current?.addressbook.contacts.get(message.sender.uri)
            for (let contact of contacts) {
                if (this.addressbookRef.current?.adoptsDisplayName(contact, message.sender.displayName, message.sender.uri)) {
                    const updatedContact = { ...contact, name: message.sender.displayName };
                    this.addressbookRef.current?.withReason('message-sender', () => this.addressbookRef.current?.update(updatedContact))
                        .catch((err) => DEBUG('Contact name not updated from message %O', updatedContact, err));
                }
            }
        } else {
            const contact = this.addressbookRef.current?.lookup(message.sender);
            if (this.state.contactCache.has(message.sender.uri)) {
                contact.name = this.state.contactCache.get(message.sender.uri);
            }
            this.addressbookRef.current?.withReason('message-sender', () => this.addressbookRef.current?.add(contact));
        }

        if (message.sender.displayName !== null
            && (!this.state.contactCache.has(message.sender.uri)
                || (this.state.contactCache.has(message.sender.uri)
                    && this.state.contactCache.get(message.sender.uri) !== message.sender.displayName)
            )
        ) {
            DEBUG('Updating contact cache');
            const oldContactCache = new Map(this.state.contactCache);
            oldContactCache.set(message.sender.uri, message.sender.displayName)
            this.setState({ contactCache: oldContactCache })
            storage.set('contactCache', Array.from(oldContactCache));
        }
        const notifiable = sylkLocationSharing.isLocationSharing(message.contentType)
            ? this._locationSharingNotifiable(message)
            : (message.contentType !== 'application/sylk-message-metadata' && message.contentType !== 'application/blink-call-detail-record');
        const path = this.router.current.getPath();
        if (path !== '/chat') {
            if (this.state.currentCall === null) {
                if (notifiable) {
                    this._notificationCenter.postNewMessage(message, () => {
                        this.lastMessageFocus = message.sender.uri;
                        this.router.current.navigate('/chat');
                    });
                }
            }
        }
        if (this.shouldUseHashRouting) {
            if (!document.hasFocus() || document.hidden) {
                if (notifiable) {
                    this._notificationCenter.postSystemNotification('New message',
                        {
                            body: `From ${message.sender.displayName || message.sender.uri}`,
                            timeout: 15,
                            silent: false
                        }
                    );
                }
            }
        }

        setTimeout(() => {
            this.calculateUnreadMessages(this.state.oldMessages);
        }, 2000);
    }

    outgoingMessage(message) {
        if (message.contentType === 'text/pgp-private-key') {
            DEBUG('Starting key import');

            const regexp = /(?<publicKey>-----BEGIN PGP PUBLIC KEY BLOCK-----[^]*-----END PGP PUBLIC KEY BLOCK-----)/ig;
            let publicKey = null
            let match = regexp.exec(message.content);
            do {
                if (match) {
                    publicKey = match.groups.publicKey;
                }
            } while ((match = regexp.exec(message.content)) !== null);

            if (publicKey !== null) {
                storage.get(`pgpKeys-${this.state.accountId}`).then(pgpKeys => {
                    if (pgpKeys && publicKey === pgpKeys.publicKey.trim()) {
                        DEBUG('Public keys are the same, aborting');
                        return;
                    }
                    if (this.state.showNewDeviceModal) {
                        this.toggleNewDeviceModal()
                    }
                    this.setState({ importMessage: message, showImportModal: true });
                });
            } else {
                if (this.state.showNewDeviceModal) {
                    this.toggleNewDeviceModal()
                }
                this.setState({ importMessage: message, showImportModal: true });
            }
        }
    }

    sendingMessage(message) {
        if (message.contentType !== 'text/pgp-private-key') {
            messageStorage.add(message).then(() => {
                if (message.contentType === 'application/sylk-message-metadata') {
                    const contact = message.receiver;
                    let oldMessages = cloneDeep(this.state.oldMessages);
                    if (oldMessages[contact]) {
                        const idx = oldMessages[contact].findIndex(x => {
                            return x.id == message.json.messageId;
                        });
                        if (idx !== -1) {
                            const metadata = [...(oldMessages[contact][idx].metadata || [])];
                            const metaIdx = metadata.findIndex(m => m.action === message.json.action);
                            if (metaIdx !== -1) {
                                metadata[metaIdx] = message.json;
                                oldMessages[contact][idx] = { ...oldMessages[contact][idx], metadata };
                                this.setState({ oldMessages });
                            }
                        }
                    }
                }
            });
        }
    }

    removeMessage(message) {
        messageStorage.removeMessage(message).then(() => {
            DEBUG('Message removed: %o', message.id);
        });
        let oldMessages = cloneDeep(this.state.oldMessages);
        let contact = message.receiver;
        if (message.state === 'received') {
            contact = message.sender.uri;
        }
        if (oldMessages[contact]) {
            oldMessages[contact] = oldMessages[contact].filter(loadedMessage => loadedMessage.id !== message.id);
        }
        this.calculateUnreadMessages(oldMessages);
        this.setState({ oldMessages: oldMessages });
        cacheStorage.remove(message.id)
            .then(() => {
                DEBUG('File removed: %s', message.id);
                return cacheStorage.remove(`thumb_${message.id}`)
            })
            .catch(() => {
                DEBUG('File not removed for %s', message.id)
            })
            .then(() => {
                DEBUG('Thumbnail removed: %s', message.id);
            })
            .catch(() => {
                DEBUG('Thumbnail not removed for %s', message.id)
            });
    }

    messageStateChanged(id, state, data, fromSync = false) {
        DEBUG('Message state changed: %o', id);
        if (this.state.importMessage && this.state.importMessage.id === id) {
            DEBUG('Skipping state update for importKeyMessage: %o', id);
            return;
        }

        messageStorage.update({ messageId: id, state });
        let found = false;
        if (state === 'accepted' && !fromSync  && messageStorage.has(id)) {
            storage.set(`lastMessageId-${this.state.accountId}`, id);
        }
        const oldMessages = cloneDeep(this.state.oldMessages);
        for (const [key, messages] of Object.entries(oldMessages)) {
            const newMessages = cloneDeep(messages).map(loadedMessage => {
                if (id === loadedMessage.id && state !== loadedMessage.state && loadedMessage.state != 'displayed') {
                    loadedMessage.state = state;
                    found = true;
                    DEBUG('Updating state for loaded messages');
                }
                return loadedMessage;
            });
            if (found) {
                oldMessages[key] = newMessages;
                this.setState({ oldMessages: oldMessages });
                break;
            }
        };
    }

    sendingDispositionNotification(id, state, error) {
        if (!error) {
            messageStorage.updateDisposition(id, state);
            let found = false;
            const oldMessages = cloneDeep(this.state.oldMessages);
            for (const [key, messages] of Object.entries(oldMessages)) {
                const newMessages = cloneDeep(messages).map(message => {
                    if (!(utils.isNodeEmitter(message))
                        && message.id === id && message.dispositionState !== state) {
                        message.dispositionState = state;
                        found = true;
                        DEBUG('Updating dispositionState for loaded messages');
                    }
                    return message;
                });
                if (found) {
                    oldMessages[key] = newMessages;
                    this.setState({ oldMessages: oldMessages });
                    break;
                }
            };
            if (state !== 'delivered') {
                this.calculateUnreadMessages(oldMessages);
            }
        }
    }

    calculateUnreadMessages(messages) {
        clearTimeout(this.unreadTimer);
        this.unreadTimer = setTimeout(() => {
            const accountMessages = this.state.account?.messages || [];
            const allMessages = [...Object.values(messages || {}).flat(), ...accountMessages];

            const unreadById = new Map();
            allMessages
                .filter(utils.countsAsUnread)
                .forEach(message => unreadById.set(message.id, message));
            const unread = [...unreadById.values()];

            const callUri = this.state.currentCall?.remoteIdentity?.uri;
            const unreadCallMessages = callUri
                ? unread.filter(message => message.sender?.uri === callUri).length
                : 0;
            DEBUG('There are %s unread messages (%s in current call)', unread.length, unreadCallMessages);
            this.setState({ unreadMessages: unread.length, unreadCallMessages });

            if (this.shouldUseHashRouting) {
                const { ipcRenderer } = window.require('electron');
                ipcRenderer.send('update-badge', unread.length === 0 ? null : unread.length);
            }
            this.unreadTimer = null;
        }, 500);
    }

    syncConversations(messages) {
        this.setState({ messagesLoading: true })
        DEBUG('Got messages from server: %o', messages);
        const promises = [];
        let lastId = '';

        if (this.state.messagesLoadingProgress) {
            this.setState({ messagesLoadingProgress: 'storing' });
        }
        messageStorage.updateIdMap();

        for (const fetchedMessage of messages) {
            lastId = fetchedMessage.id;

            if (fetchedMessage.contentType === 'message/imdn'
                || fetchedMessage.contentType === 'message/imdn+json') {
                let decodedContent = fetchedMessage.content;
                promises.push(messageStorage.update({ messageId: decodedContent.message_id, state: decodedContent.state }));
                continue;
            }
            if (fetchedMessage.contentType === 'application/sylk-conversation-remove') {
                const contact = fetchedMessage.content
                promises.push(messageStorage.remove(contact));
                continue;
            }
            if (fetchedMessage.contentType === 'application/sylk-message-remove') {
                const message = fetchedMessage.content;
                message.id = message.message_id;
                message.receiver = message.contact;
                promises.push(messageStorage.removeMessage(message).then(() => {
                    DEBUG('Message removed: %o, %o', message.id, message.contact);
                }));
                continue;
            }

            if (fetchedMessage.contentType === 'application/sylk-conversation-read') {
                const contact = fetchedMessage.content
                promises.push(messageStorage.getParsed(contact).then(storedMessages => {
                    if (!storedMessages) {
                        return;
                    }
                    for (let message of storedMessages) {
                        if (message.state == 'received'
                            && message.dispositionState !== 'displayed'
                            && message.dispositionNotification.indexOf('display') !== -1
                        ) {
                            this.sendingDispositionNotification(message.id, 'displayed')
                        }
                    }
                }));
                continue;
            }
            if (!utils.isStorable(fetchedMessage)) return;

            let message = Object.assign({}, fetchedMessage);

            promises.push(messageStorage.add(fetchedMessage));

            if (message.state == 'received'
                && message.dispositionNotification.indexOf('positive-delivery') !== -1
            ) {
                this.state.account.sendDispositionNotification(
                    message.receiver,
                    message.id,
                    message.timestamp,
                    'delivered'
                );
            }
        }
        if (lastId !== '') {
            promises.push(storage.set(`lastMessageId-${this.state.accountId}`, lastId));
        }
        Promise.all(promises).then(() => {
            if (messages.length !== 0) {
                this.state.account?.syncConversations(lastId, (error) => {
                    if (error) {
                        this.retransmitMessages();
                        this.messagesSynced = true;
                        this.setState(
                            { messagesLoading: false, messagesLoadingProgress: false },
                            () => this.updateAddressbook()
                        );
                    }
                })
                return;
            }
            messageStorage.loadLastMessages().then(messages => {
                this.messagesSynced = true;
                this.setState(
                    { oldMessages: messages, messagesLoading: false, messagesLoadingProgress: false },
                    () => this.updateAddressbook()
                );
                this.calculateUnreadMessages(messages);
                setImmediate(() => this.retransmitMessages());
                if (this.state.transmitKeys) {
                    setImmediate(() => {
                        storage.get(`pgpKeys-${this.state.accountId}`).then(pgpKeys => {
                            if (pgpKeys) {
                                if (Object.keys(this.state.oldMessages).length === 0) {
                                    this.state.account.sendMessage('inital_key@to.store.in.sylkserver.info', pgpKeys.publicKey, 'text/pgp-public-key');
                                    return;
                                }
                                for (let contact of Object.keys(this.state.oldMessages)) {
                                    if (contact !== this.state.accountId) {
                                        this.state.account.sendMessage(contact, pgpKeys.publicKey, 'text/pgp-public-key')
                                    }
                                }
                            }
                        });
                        this.setState({ transmitKeys: false });
                    });
                }
            })
            .catch((error) => {
                DEBUG('Failed to load last messages: %o', error);
                this.setState({ messagesLoading: false, messagesLoadingProgress: false });
            });
        }
        );
    }

    readConversation(contact) {
        const oldMessages = cloneDeep(this.state.oldMessages);
        const messages = oldMessages[contact];
        let found = false;
        const newMessages = cloneDeep(messages).map(message => {
            messageStorage.updateDisposition(message.id, 'displayed');
            if (!(utils.isNodeEmitter(message))
                && message.state == 'received'
                && message.dispositionState !== 'displayed'
                && message.dispositionNotification.indexOf('display') !== -1
            ) {
                message.dispositionState = 'displayed';
                DEBUG('Updating dispositionState for loaded message');
                found = true;
            }
            return message;
        });
        if (found) {
            oldMessages[contact] = newMessages;
        }
        for (let message of this.state.account.messages) {
            if (message.sender.uri === contact
                && message.state === 'received'
                && message.dispositionNotification.indexOf('display') !== -1
            ) {
                messageStorage.updateDisposition(message.id, 'displayed');
            }
        }
        this.calculateUnreadMessages(oldMessages);
        this.setState({ oldMessages: oldMessages });
    }

    removeConversation(contact, deleteFromServer = false) {
        if (typeof contact !== 'string') {
            for (let uri of contact.uris) {
                if (this.addressbookRef.current.addressbook.contacts.get(uri.uri)?.length == 1) {
                    this.removeConversation(uri.uri, deleteFromServer)
                }
            }
            return;
        }

        this.retransmittedMessages = this.retransmittedMessages.filter(message => message.receiver !== 'contact');
        messageStorage.remove(contact)
        cacheStorage.removeAll(contact)
        let oldMessages = cloneDeep(this.state.oldMessages);
        delete oldMessages[contact];
        if (deleteFromServer) {
            this.state.account.removeConversation(contact);
        }
        if (this.lastMessageFocus === contact) {
            this.lastMessageFocus = '';
        }
        this.calculateUnreadMessages(oldMessages);
        this.setState({ oldMessages: oldMessages });
    }


    conferenceInvite(data) {
        DEBUG('Conference invite from %o to %s', data.originator, data.room);
        if (this.state.currentCall && this.state.targetUri === data.room) {
            DEBUG('Skipped conference invite since you are already in the room: %s', data.room);
            return
        }

        this._notificationCenter.postSystemNotification('Conference invite', { body: `From ${data.originator.displayName || data.originator.uri} for room ${data.room}`, timeout: 15, silent: false });
        this._notificationCenter.postConferenceInvite(data.originator, data.room, () => {
            if (this.state.currentCall !== null) {
                this.state.currentCall.removeListener('stateChanged', this.callStateChanged);
                this.remoteAudio.current.srcObject = null;
                this.state.currentCall.terminate();
                this.setState({ currentCall: null, showIncomingModal: false, localMedia: null, generatedVideoTrack: false });
                this.savedConferenceState = null;
            }
            setTimeout(() => {
                this.startConference(data.room);
            });
        });
    }

    startPreview() {
        this.router.current.navigate('/preview');
    }

    addCallHistoryEntry(uri) {
        if (this.state.mode === MODE_NORMAL) {
            history.add(uri).then((entries) => {
                this.setState({ history: entries });
            });
        } else {
            let entries = this.state.history.slice();
            if (entries.length !== 0) {
                const idx = entries.indexOf(uri);
                if (idx !== -1) {
                    entries.splice(idx, 1);
                }
                entries.unshift(uri);
                // keep just the last 50
                entries = entries.slice(0, 50);
            } else {
                entries = [uri];
            }
            this.setState({ history: entries });
        }
    }

    getServerHistory() {
        if (!config.useServerCallHistory) {
            return;
        }

        if (this.state.mode === MODE_GUEST_CALL || this.state.mode === MODE_GUEST_CONFERENCE) {
            return;
        }

        DEBUG('Requesting call history from server');
        let getServerCallHistory = new DigestAuthRequest(
            'GET',
            `${config.serverCallHistoryUrl}?action=get_history&realm=${this.state.account.id.split('@')[1]}`,
            this.state.account.id.split('@')[0],
            this.state.password
        );
        // Disable logging
        getServerCallHistory.loggingOn = false;
        getServerCallHistory.request((data) => {
            if (data.success !== undefined && data.success === false) {
                DEBUG('Error getting call history from server: %o', data.error_message)
                return;
            }
            let history = []
            if (data.placed) {
                data.placed.map(elem => { elem.direction = 'placed'; return elem });
            }
            if (data.received) {
                data.received.map(elem => { elem.direction = 'received'; return elem });
            }
            history = data.placed;
            if (data.received && history) {
                history = history.concat(data.received);
            }
            if (history) {
                history.sort((a, b) => {
                    return new Date(b.startTime) - new Date(a.startTime);
                });
                const known = [];
                history = history.filter((elem) => {
                    if (known.indexOf(elem.remoteParty) <= -1) {
                        // if ((elem.media.indexOf('audio') > -1 || elem.media.indexOf('video') > -1) &&
                        if (elem.remoteParty !== this.state.account.id || elem.direction !== 'placed') {
                            known.push(elem.remoteParty);
                            return elem;
                        }
                    }
                });
                history = history.map(elem => ({
                    ...elem,
                    remoteParty: elem.remoteParty.replace(
                        `@${config.conference.sipBridge}`,
                        `@${config.defaultConferenceDomain}`
                    )
                }));
                this.setState({ serverHistory: history });
            }
        }, (errorCode) => {
            DEBUG('Error getting call history from server: %o', errorCode)
        });
    }

    checkRoute(nextPath, navigation, match) {
        if (nextPath !== this.prevPath) {
            DEBUG(`Transition from ${this.prevPath} to ${nextPath}`);

            // Don't navigate if the app is not supported
            if (!window.RTCPeerConnection && nextPath !== '/not-supported') {
                this.router.current.navigate('/not-supported');
                this.forceUpdate();
                return false;
            }

            if (config.useServerCallHistory && nextPath === '/ready' && this.state.registrationState === 'registered') {
                this.getServerHistory();
            }
            // Press back in ready after a login, prevent initial navigation
            // don't deny if there is no registrationState (connection fail)
            if (this.prevPath === '/ready' && nextPath === '/login' && this.state.registrationState !== null) {
                DEBUG('Transition denied redirecting to /logout');
                this.router.current.navigate('/logout');
                return false;

                // Press back in ready after a call
            } else if ((nextPath === '/call' || nextPath === '/conference') && this.state.localMedia === null && this.state.registrationState === 'registered') {
                return false;

                // Press back from within a call/conference, don't navigate terminate the call and
                // let termination take care of navigating
            } else if (nextPath === '/ready' && this.state.registrationState === 'registered' && this.state.currentCall !== null) {
                this.state.currentCall.terminate();
                return false;

                // Guest call ended, needed to logout and display msg and logout
            } else if (nextPath === '/ready' && (this.state.mode === MODE_GUEST_CALL || this.state.mode === MODE_GUEST_CONFERENCE)) {
                this.router.current.navigate('/logout');
                this.forceUpdate();
            }

            // Preserve entry path
            if (nextPath === '/ready' || nextPath === '/chat') {
                this.entryPath = nextPath;
            }
        }
        this.prevPath = nextPath;
    }

    saveConferenceState(state) {
        this.savedConferenceState = state;
    };

    getConferenceState() {
        return this.savedConferenceState;
    };

    openReportAbuse(context = {}) {
        this.setState({ showReportAbuse: true, reportContext: context });
    }

    closeReportAbuse() {
        this.setState({ showReportAbuse: false });
    }

    sendAbuseReport(content, details) {
        const supportUri = utils.getSupportUri(config);
        if (!supportUri || !this.state.account) {
            this._notificationCenter.postAbuseReportFailed();
            return;
        }

        const extraDetails  = {
            originAgent : this.originAgent,
            originDeviceId : this.state.originDeviceId
        };

        const body = utils.buildAbuseReport(content, details, extraDetails);

        const message = this.state.account.sendMessage(
            supportUri,
            body,
            'text/plain',
            {},
            (error) => {
                if (error) {
                    DEBUG('Could not send abuse report', error);
                    this._notificationCenter.postAbuseReportFailed();
                } else {
                    this._notificationCenter.postAbuseReportSent();
                }
            }
        );
        this.forceUpdate();
    }

    render() {
        if (this.redirectTo !== null) {
            return null;
        }

        let loadingScreen;
        let redialScreen;
        let incomingCallModal;
        let incomingWindow;
        let screenSharingModal;
        let footerBox = <FooterBox />;

        if (this.state.loading !== null) {
            loadingScreen = <LoadingScreen text={this.state.loading} />;
        }

        if (this.state.showRedialScreen) {
            redialScreen = (
                <RedialScreen
                    router={this.router.current}
                    hide={this.toggleRedialScreen}
                />
            );
        }

        if (this.state.showIncomingModal) {
            incomingCallModal = (
                <CSSTransition
                    key="incoming"
                    classNames="incoming-modal"
                    timeout={{ enter: 300, exit: 300 }}
                >
                    <IncomingCallModal
                        call={this.state.inboundCall}
                        onAnswer={this.answerCall}
                        onHangup={this.rejectCall}
                        autoFocus={this.state.propagateKeyPress === false}
                    />
                </CSSTransition>
            );
            if (this.shouldUseHashRouting) {
                incomingWindow = (
                    <IncomingCallWindow
                        enabled={!this.state.haveFocus}
                        onAnswer={this.answerCall}
                        onHangup={this.rejectCall}
                        setFocus={this.setFocusEvents}
                    >
                        <IncomingCallModal
                            call={this.state.inboundCall}
                            onAnswer={this.answerCall}
                            onHangup={this.rejectCall}
                            autoFocus={this.state.propagateKeyPress === false}
                            compact={true}
                            lookup={this.addressbookRef.current?.lookup}
                        />
                    </IncomingCallWindow>
                );
            }
        }

        if (this.shouldUseHashRouting) {
            screenSharingModal = (
                <ScreenSharingModal
                    show={this.state.showScreenSharingModal}
                    close={this.toggleScreenSharingModal}
                    getLocalScreen={this.getLocalScreen}
                />
            );
        }

        if (this.state.localMedia || this.state.registrationState === 'registered') {
            footerBox = '';
        }
        return (
            <div>
                <NotificationCenter ref={this.notificationCenterRef} />
                {loadingScreen}
                {redialScreen}
                {footerBox}
                <ShortcutsModal show={this.state.showShortcutsModal} close={this.toggleShortcutsModal} />
                <ScreenShareRequestModal
                    show={this.state.screenShareRequestModal.show}
                    close={this.closeScreenShareRequestModal}
                    fromUri={this.state.screenShareRequestModal.fromUri}
                    fromName={this.state.screenShareRequestModal.fromName}
                    onAccept={this.acceptScreenShareRequest}
                    onDecline={this.declineScreenShareRequest}
                />
                <LogoutModal
                    show={this.state.showLogoutModal}
                    close={this.toggleLogoutModal}
                    logout={(removeData) => {
                        this.toggleLogoutModal();
                        this.logout(removeData);
                    }}
                />
                <EncryptionModal
                    show={this.state.showEncryptionModal}
                    close={this.toggleEncryptionModal}
                    export={this.state.export}
                    useExistingKey={this.useExistingKey}
                    exportKey={(password) => {
                        this.state.account.exportPrivateKey(password)
                    }}
                />
                <NewDeviceModal
                    show={this.state.showNewDeviceModal}
                    close={this.toggleNewDeviceModal}
                    generatePGPKeys={() => {
                        this.setState({ loading: 'Generating keys for PGP encryption' });
                        setImmediate(() => {
                            this.state.account.generatePGPKeys((result) => {
                                storage.set(`pgpKeys-${this.state.accountId}`, result);
                                this.toggleNewDeviceModal();
                                this.setState({ loading: null, transmitKeys: true });
                                this.listenForPublicKeys();
                                this.enableMessaging();
                            });
                        });
                    }}
                    private={this.state.mode === MODE_PRIVATE}
                />
                <ImportModal
                    importKey={this.importKey}
                    message={this.state.importMessage}
                    account={this.state.account}
                    show={this.state.showImportModal}
                    close={this.toggleImportModal}
                />
                <AudioPlayer ref={this.audioPlayerInbound} sourceFile="assets/sounds/inbound_ringtone.wav" />
                <AudioPlayer ref={this.audioPlayerOutbound} sourceFile="assets/sounds/outbound_ringtone.wav" />
                <AudioPlayer ref={this.audioPlayerHangup} sourceFile="assets/sounds/hangup_tone.wav" />
                <audio id="remoteAudio" ref={this.remoteAudio} autoPlay />
                <ParticipantAudioManager ref={this.audioManager} />
                {screenSharingModal}
                <ConfigProvider domain={this.state.domain} onConfigReady={this.onConfigReady}>
                    <PreferencesProvider account={this.state.account} ref={this.preferencesRef}>
                        <AddressBookProvider
                            connection={this.state.connection}
                            contactCache={this.state.contactCache}
                            account={this.state.account} ref={this.addressbookRef}
                            onContactRemoved={this.removeConversation}
                            onAddressbookReady={this.onAddressbookReady}
                            originAgent={`Blink ${this.shouldUseHashRouting ? 'Desktop' : 'Web'} PACKAGE_VERSION`}
                            originDeviceId={this.state.originDeviceId}
                        >
                            <TransitionGroup>
                                {incomingCallModal}
                            </TransitionGroup>
                            {incomingWindow}

                            <ReportAbuseModal
                                show={this.state.showReportAbuse}
                                close={this.closeReportAbuse}
                                onConfirm={this.sendAbuseReport}
                                sipCallId={this.state.reportContext.sipCallId}
                                reportedUser={this.state.reportContext.reportedUser}
                                roomId={this.state.reportContext.roomId}
                            />
                            <PreferencesModal  show={this.state.showPreferencesModal} close={()=> this.setState({showPreferencesModal: false})}/>
                            <Locations hash={this.shouldUseHashRouting} ref={this.router} onBeforeNavigation={this.checkRoute}>
                                <Location path="/" handler={this.main} />
                                <Location path="/login" handler={this.login} />
                                <Location path="/logout" handler={this.logout} />
                                <Location path="/ready" handler={this.ready} />
                                <Location path="/call" handler={this.call} />
                                <Location path="/call/:targetUri" urlPatternOptions={{ segmentValueCharset: 'a-zA-Z0-9-_ \.@' }} handler={this.callByUri} />
                                <Location path="/call-complete" handler={this.callComplete} />
                                <Location path="/chat" handler={this.chat} />
                                <Location path="/conference" handler={this.conference} />
                                <Location path="/conference/:targetUri" urlPatternOptions={{ segmentValueCharset: 'a-zA-Z0-9-_~ %\.@' }} handler={this.conferenceByUri} />
                                <Location path="/not-supported" handler={this.notSupported} />
                                <Location path="/preview" handler={this.preview} />
                                <NotFound handler={this.notFound} />
                            </Locations>
                        </AddressBookProvider>
                    </PreferencesProvider>
                </ConfigProvider>
            </div>
        );
    }

    notSupported() {
        const errorMsg = (
            <span>
                This application works in a browser that supports WebRTC (like recent versions
                of <a href="https://www.google.com/chrome/browser/desktop/" target="_blank" rel="noopener noreferrer">Chrome</a> or <a href="https://www.mozilla.org/firefox/new/" target="_blank" rel="noopener noreferrer">Firefox</a>)
                or in the standalone <a href="http://sylkserver.com/download/" target="_blank" rel="noopener noreferrer">Blink Desktop application.</a>
            </span>
        );
        return (
            <div>
                <ErrorPanel errorMsg={errorMsg} />
                <RegisterBox
                    registrationInProgress={false}
                    handleRegistration={() => { }}
                />
            </div>
        );
    }

    chatWrapper(embed = false, hideCallButtons = false) {
        const removeChat = (contact) => {
            // DEBUG("REMOVE %s", contact);
            this.removeConversation(contact, true);
        };

        const loadMoreMessages = (key) => {
            messageStorage.loadMoreMessages(key).then((cache) => {
                if (cache) {
                    let oldMessages = cloneDeep(this.state.oldMessages);
                    oldMessages[key] = cache.concat(oldMessages[key]);
                    this.setState({ oldMessages: oldMessages, storageLoadEmpty: false });
                    return;
                }
                this.setState({ storageLoadEmpty: true });
            });
        };

        const removeMessage = (message) => {
            messageStorage.removeMessage(message).then(() => {
                DEBUG('Message removed: %o', message.id);
            });
            if (message.contentType == ('application/sylk-file-transfer')) {
                cacheStorage.remove(message.id)
                    .then(() => {
                        DEBUG('File removed: %s', message.id);
                        return cacheStorage.remove(`thumb_${message.id}`)
                    })
                    .catch(() => {
                        DEBUG('File not removed for %s', message.id)
                    })
                    .then(() => {
                        DEBUG('Thumbnail removed: %s', message.id);
                    })
                    .catch(() => {
                        DEBUG('Thumbnail not removed for %s', message.id)
                    })
            }
            let oldMessages = cloneDeep(this.state.oldMessages);
            let contact = message.receiver;
            if (message.state === 'received') {
                contact = message.sender.uri;
            }
            this.state.account.removeMessage(message);
            if (oldMessages[contact]) {
                oldMessages[contact] = oldMessages[contact].filter(loadedMessage => loadedMessage.id !== message.id);
            }
            this.setState({ oldMessages: oldMessages });
        };

        const sendPublicKey = (uri) => {
            storage.get(`pgpKeys-${this.state.accountId}`).then(pgpKeys => {
                if (pgpKeys) {
                    this.state.account.sendMessage(uri, pgpKeys.publicKey, 'text/pgp-public-key');
                }
            });
        };
        const domain = this.state.currentCall && this.state.currentCall.remoteIdentity.uri.substring(this.state.currentCall.remoteIdentity.uri.indexOf('@') + 1) || '';
        let lastMessageFocus = this.lastMessageFocus
        if (embed && !domain.startsWith('guest.')) {
            lastMessageFocus = this.state.currentCall && this.state.currentCall.remoteIdentity.uri || '';
        }
        return (
            <Chat
                key={this.state.accountId}
                account={this.state.account}
                contactCache={this.state.contactCache}
                oldMessages={this.state.oldMessages}
                startCall={this.startChatCall}
                propagateKeyPress={this.togglePropagateKeyPress}
                focusOn={lastMessageFocus}
                removeChat={removeChat}
                loadMoreMessages={loadMoreMessages}
                lastContactSelected={(uri) => {
                    this.lastMessageFocus = uri;
                }}
                removeMessage={removeMessage}
                isLoadingMessages={this.state.messagesLoading}
                sendPublicKey={sendPublicKey}
                embed={embed}
                hideCallButtons={hideCallButtons}
                notificationCenter={this.notificationCenter}
                storageLoadEmpty={this.state.storageLoadEmpty}
                noConnection={this.state.connection.state !== 'ready'}
                onReportAbuse={this.openReportAbuse}
            />
        );
    }

    notFound() {
        const status = {
            title: '404',
            message: 'Oops, the page your looking for can\'t found: ' + window.location.pathname,
            level: 'danger',
            width: 'large'
        }
        return (
            <StatusBox
                {...status}
            />
        );
    }

    navbar() {
        return (
            <NavigationBar
                notificationCenter={this.notificationCenter}
                account={this.state.account}
                logout={this.toggleLogoutModal}
                preview={this.startPreview}
                togglePreferences={this.togglePreferencesModal}
                toggleMute={this.toggleMute}
                toggleShortcuts={this.toggleShortcutsModal}
                router={this.router.current}
                enableMessaging={this.state.enableMessaging}
                exportPrivateKey={() => this.setState({ export: true, showEncryptionModal: true })}
                unreadMessages={this.state.unreadMessages}
            />
        );
    }

    ready() {
        return (
            <div>
                {this.navbar()}
                <ReadyBox
                    account={this.state.account}
                    startCall={this.startCall}
                    startConference={this.startConference}
                    startChat={(uri) => {
                        this.lastMessageFocus = uri;
                        this.router.current.navigate('/chat');
                    }}
                    missedTargetUri={this.state.missedTargetUri}
                    history={this.state.history}
                    key={this.state.missedTargetUri}
                    serverHistory={this.state.serverHistory}
                    noConnection={this.state.connection.state !== 'ready'}
                    stereoEnabled={Boolean(this.preferencesRef.current?.getPreferences()?.enableStereo)}
                    onReportAbuse={this.openReportAbuse}
                />
            </div>
        );
    }

    preview() {
        return (
            <div>
                <Preview
                    hangupCall={this.hangupCall}
                />
            </div>
        );
    }

    call() {
        return (
            <React.Fragment>
                <Call
                    localMedia={this.state.localMedia}
                    account={this.state.account}
                    targetUri={this.state.targetUri}
                    currentCall={this.state.currentCall}
                    escalateToConference={this.escalateToConference}
                    hangupCall={this.hangupCall}
                    shareScreen={this.switchScreensharing}
                    generatedVideoTrack={this.state.generatedVideoTrack}
                    toggleChatInCall={this.toggleChatInCall}
                    inlineChat={this.chatWrapper(true)}
                    unreadMessages={{ total: this.state.unreadMessages, call: this.state.unreadCallMessages }}
                    notificationCenter={this.notificationCenter}
                    propagateKeyPress={this.state.propagateKeyPress}
                    remoteAudio={this.remoteAudio}
                    stereo={this.state.callStereo}
                    onStereoChanged={this.callStereoChanged}
                    stereoEnabled={Boolean(this.preferencesRef.current?.getPreferences()?.enableStereo)}
                    getPreferences={() => this.preferencesRef.current?.getPreferences() || {}}
                />
            </React.Fragment>
        )
    }

    callByUri(urlParameters) {
        // check if the uri contains a domain
        if (urlParameters.targetUri.indexOf('@') === -1) {
            const status = {
                title: 'Invalid user',
                message: `Oops, the domain of the user is not set in '${urlParameters.targetUri}'`,
                level: 'danger',
                width: 'large'
            }
            return (
                <StatusBox
                    {...status}
                />
            );
        }
        return (
            <CallByUriBox
                handleCallByUri={this.handleCallByUri}
                notificationCenter={this.notificationCenter}
                targetUri={urlParameters.targetUri}
                localMedia={this.state.localMedia}
                account={this.state.account}
                currentCall={this.state.currentCall}
                hangupCall={this.hangupCall}
                shareScreen={this.switchScreensharing}
                generatedVideoTrack={this.state.generatedVideoTrack}
                getLocalMedia={this.getLocalMedia}
                remoteAudio={this.remoteAudio}
            />
        );
    }

    callComplete() {
        return (
            <CallCompleteBox
                wasCall={this.state.mode === MODE_GUEST_CALL}
                targetUri={this.state.targetUri || this.state.previousTargetUri}
                failureReason={this.state.failureReason}
                retryHandler={this.handleRetry}
            />
        )
    }

    chat() {
        let call = false;
        call = this.showCall && this.state.localMedia !== null && (this.state.targetUri || this.state.inboundCall != null);
        if (call) {
            this.audioManager.current.setAllMute(false);
        }
        return (
            <div>
                {this.navbar()}
                {this.state.messagesLoadingProgress &&
                    <MessagesLoadingScreen progress={this.state.messagesLoadingProgress} />
                }
                {(call) &&
                    <ChatCall
                        localMedia={this.state.localMedia}
                        account={this.state.account}
                        targetUri={this.state.targetUri}
                        currentCall={this.state.currentCall}
                        hangupCall={this.hangupCall}
                        remoteAudio={this.remoteAudio}
                        router={this.router.current}
                        notificationCenter={this.notificationCenter}
                        stereo={this.state.callStereo}
                    />
                }
                {this.chatWrapper(false, Boolean(call))}
            </div>
        )
    }

    conference() {
        this.audioManager.current.setAllMute(true);
        return (
            <React.Fragment>
                <Conference
                    notificationCenter={this.notificationCenter}
                    localMedia={this.state.localMedia}
                    account={this.state.account}
                    targetUri={this.state.targetUri}
                    currentCall={this.state.currentCall}
                    participantsToInvite={this.participantsToInvite}
                    hangupCall={this.hangupCall}
                    shareScreen={this.switchScreensharing}
                    generatedVideoTrack={this.state.generatedVideoTrack}
                    propagateKeyPress={this.togglePropagateKeyPress}
                    toggleShortcuts={this.toggleShortcutsModal}
                    roomMedia={this.state.roomMedia}
                    lowBandwidth={this.state.lowBandwidth}
                    toggleChatInCall={this.toggleChatInConference}
                    unreadMessages={{ total: this.state.unreadMessages }}
                    audioManager={this.audioManager.current}
                    saveState={this.saveConferenceState}
                    getSavedState={this.getConferenceState}
                    stereo={this.state.callStereo}
                    switchStereo={this.switchConferenceStereo}
                />
            </React.Fragment>
        )
    }

    conferenceByUri(urlParameters) {
        const targetUri = utils.normalizeUri(urlParameters.targetUri, config.defaultConferenceDomain);
        const idx = targetUri.indexOf('@');
        const uri = {};
        const pattern = /^[A-Za-z0-9\-\_]+$/g;
        uri.user = targetUri.substring(0, idx);

        // check if the uri.user is valid
        if (!pattern.test(uri.user)) {
            const status = {
                title: 'Invalid conference',
                message: `Oops, the conference ID is invalid: ${targetUri}`,
                level: 'danger',
                width: 'large'
            }
            return (
                <StatusBox
                    {...status}
                />
            );
        }

        return (
            <ConferenceByUriBox
                notificationCenter={this.notificationCenter}
                handler={this.handleConferenceByUri}
                targetUri={targetUri}
                localMedia={this.state.localMedia}
                account={this.state.account}
                currentCall={this.state.currentCall}
                hangupCall={this.hangupCall}
                shareScreen={this.switchScreensharing}
                generatedVideoTrack={this.state.generatedVideoTrack}
                propagateKeyPress={this.togglePropagateKeyPress}
                toggleShortcuts={this.toggleShortcutsModal}
                lowBandwidth={this.state.lowBandwidth}
                getLocalMedia={this.getLocalMediaGuestWrapper}
                audioManager={this.audioManager.current}
                saveState={this.saveConferenceState}
                getSavedState={this.getConferenceState}
            />
        );
    }

    login() {
        let registerBox;
        let statusBox;
        if (this.state.status !== null) {
            statusBox = (
                <StatusBox
                    message={this.state.status.msg}
                    level={this.state.status.level}
                    width="medium"
                />
            );
        }

        if (this.state.registrationState !== 'registered') {
            registerBox = (
                <RegisterBox
                    registrationInProgress={this.state.registrationState !== null && this.state.registrationState !== 'failed'}
                    handleRegistration={this.handleRegistration}
                    autoLogin={this.shouldUseHashRouting}
                />
            );
        }

        return (
            <div>
                {registerBox}
                {statusBox}
            </div>
        );
    }

    logout(removeData = false) {
        if (this.loggingOut) return <div></div>;
        this.loggingOut = true;

        setTimeout(async () => {
            if (this.state.registrationState !== null && (this.state.mode === MODE_NORMAL || this.state.mode === MODE_PRIVATE)) {
                this.state.account.unregister();
            }

            if (this.shouldUseHashRouting) {
                const ipcRenderer = window.require('electron').ipcRenderer;
                ipcRenderer.send('update-badge', null);
            }
            if (removeData === true) {
                DEBUG('Clearing message storage for: %s', this.state.accountId);
                await Promise.all([messageStorage.dropInstance().then(() => {
                    messageStorage.close();
                    DEBUG('Closing message storage: %s', this.state.accountId);
                    this.setState({ oldMessages: {} });
                })]);
                DEBUG('Clearing addressbook storage storage for: %s', this.state.accountId);
                await Promise.all([addressbookStorage.dropInstance().then(() => {
                    addressbookStorage.close();
                    DEBUG('Closing storage: %s', this.state.accountId);
                    this.setState({ oldMessages: {} });
                })]);
                storage.remove(`pgpKeys-${this.state.accountId}`);
                storage.remove(`lastMessageId-${this.state.accountId}`);
            } else {
                messageStorage.close();
                addressbookStorage.close();
            }

            if (this.shouldUseHashRouting || removeData === true) {
                DEBUG('Clearing password: %s', this.state.accountId);
                await storage.set('account', { accountId: this.state.accountId, password: '' });
            }

            this.setState({ registrationState: null }, () => {
                if (config.showGuestCompleteScreen && (this.state.mode === MODE_GUEST_CALL || this.state.mode === MODE_GUEST_CONFERENCE)) {
                    this.router.current.navigate('/call-complete');
                } else {
                    this.router.current.navigate('/login');
                }

                if (this.state.account !== null) {
                    this.state.account.off('registrationStateChanged', this.registrationStateChanged);
                    try {
                        this.state.connection.removeAccount(this.state.account,
                            (error) => {
                                if (error) {
                                    DEBUG(error);
                                }
                            }
                        );
                    } catch (error) {
                        DEBUG(error);
                    }
                }

                if (this.state.connection.state !== 'ready') {
                    this.state.connection.close();
                }
                this.addressbookRef.current?.reset();
                this.isRetry = false;
                this.messagesSynced = false;
                this.addressbookReady = false;
                this.addingContacts.clear();
                this.setState(
                    {
                        account: null,
                        status: null,
                        serverHistory: [],
                        password: '',
                        oldMessages: {},
                        enableMessaging: false,
                        accountId: '',
                        unreadMessages: 0,
                        unreadCallMessages: 0,
                        history: [],
                        contactCache: new Map(),
                        lastMessageFocus: ''
                    },
                    () => {
                        this.loggingOut = false;
                    }
                );
            });
        });
        return <div></div>;
    }

    main() {
        return (
            <div></div>
        );
    }
}


ReactDOM.render((<Blink />), document.getElementById('app'));
