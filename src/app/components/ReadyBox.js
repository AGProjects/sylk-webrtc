'use strict';

const React = require('react');
const PropTypes = require('prop-types');
const { default: clsx } = require('clsx');
const { Box, Grid, Menu, MenuItem, ListItemIcon, Fade, IconButton} = require('@material-ui/core');
const { InView } = require('react-intersection-observer');
const CloseIcon = require('@material-ui/icons/Close').default;

const ConferenceModal = require('./ConferenceModal');
const HistoryCard = require('./HistoryCard');
const HistoryTileBox = require('./HistoryTileBox');
const FooterBox = require('./FooterBox');
const URIInput = require('./URIInput');
const { Button } = require('../MaterialUIAsBootstrap');
const storage = require('../storage');
const config = require('../config');
const utils = require('../utils');
const { AddressbookContext } = require('../AddressbookProvider');


function uniqueMixedArray(arr, objectFilterSet = new Set()) {
    const seen = new Set(); // voor strings
    const result = [];

    for (const item of arr) {
        if (typeof item === 'string') {
            if (!seen.has(item) && !objectFilterSet.has(item)) {
                seen.add(item);
                result.push(item);
            }
        } else {
            if (!seen.has(item)) {
                seen.add(item);
                result.push(item);
            }
        }
    }

    return result;
}

const getPlaceholders = (domain, testTargets) => [
    'Name, e.g. Alice',
    `Address, e.g. alice@${domain}`,
    // 'Phone number, e.g. +31612345678',
    ...testTargets.map(t => `Type "${t.uri.split('@')[0]}" to ${t.name.toLowerCase()}`)
];

const DEFAULT_TEST_TARGETS = [
    { uri: '4444', name: 'Test microphone' },
    { uri: '3333', name: 'Test video' }
];

const ICONS = ['fa-microphone', 'fa-play'];

const hasTag = (t, tag) => Array.isArray(t.tags)
    ? t.tags.includes(tag)
    : String(t.tags || '').split(',').map(s => s.trim()).includes(tag);

const getTestTargets = () => {
    if (!Array.isArray(config.testNumbers)) {
        return DEFAULT_TEST_TARGETS;
    }
    return config.testNumbers.filter(t => t?.uri && !hasTag(t, 'support'));
};

const hintsKey = (account) => `hintsDismissed-${account.id}`;

class ReadyBox extends React.Component {
    static contextType = AddressbookContext;

    constructor(props) {
        super(props);
        this.state = {
            targetUri: this.props.missedTargetUri,
            showConferenceModal: false,
            sticky: false,
            height: utils.getWindowHeight() - 50,
            callMenuAnchor: null,
            placeholderIdx: 0,
            hintsDismissed: true
        };
        this.stickyTopRef = React.createRef();

        // ES6 classes no longer autobind
        this.handleTargetChange = this.handleTargetChange.bind(this);
        this.handleTargetSelect = this.handleTargetSelect.bind(this);
        this.handleAudioCall = this.handleAudioCall.bind(this);
        this.handleVideoCall = this.handleVideoCall.bind(this);
        this.handleChat = this.handleChat.bind(this);
        this.showConferenceModal = this.showConferenceModal.bind(this);
        this.handleConferenceCall = this.handleConferenceCall.bind(this);
        this.handleResize = this.handleResize.bind(this);
        this.openCallMenu = this.openCallMenu.bind(this);
        this.closeCallMenu = this.closeCallMenu.bind(this);
        this.handleStereoCall = this.handleStereoCall.bind(this);
        this.dismissHints = this.dismissHints.bind(this);
        this.conference = '';
    }

    componentDidMount() {
        this.observer = new IntersectionObserver(([e]) => {
            this.setState({ sticky: e.intersectionRatio < 1 });
        }, { threshold: [1] });
        this.observer.observe(this.stickyTopRef.current);
        window.addEventListener('resize', this.handleResize);
        this.placeholderTimer = setInterval(() => {
            if (this.state.targetUri.length === 0) {
                this.setState(s => ({ placeholderIdx: s.placeholderIdx + 1 }));
            }
        }, 4000);
        this.loadHintsDismissed();
    }

    componentWillUnmount() {
        this.unmounted = true;
        this.observer.unobserve(this.stickyTopRef.current);
        window.removeEventListener('resize', this.handleResize);
        clearInterval(this.placeholderTimer);
    }

    getTargetUri() {
        const defaultDomain = this.props.account.id.substring(this.props.account.id.indexOf('@') + 1);
        return utils.normalizeUri(this.state.targetUri, defaultDomain);
    }

    handleTargetChange(value) {
        if (value.startsWith(config.publicUrl)) {
            const url = new URL(value);
            if (url.pathname.startsWith('/conference')) {
                this.conference = url.pathname.split('/').pop();
                this.setState({ showConferenceModal: true });
            } else if (url.pathname.startsWith('/call')) {
                value = url.pathname.split('/').pop();
            }
        }
        this.setState({ targetUri: value });
    }

    handleTargetSelect() {
        if (this.props.noConnection) {
            return;
        }
        // the user pressed enter, start a video call by default
        if (this.state.targetUri.endsWith(`@${config.defaultConferenceDomain}`)) {
            this.props.startConference(this.state.targetUri);
        } else {
            this.props.startCall(this.getTargetUri(), { audio: true, video: true });
        }
    }

    handleAudioCall(event) {
        if (event) {
            event.preventDefault();
        }
        if (this.state.targetUri.endsWith(`@${config.defaultConferenceDomain}`)) {
            this.props.startConference(this.state.targetUri, {
                mediaConstraints: { audio: true, video: false }
            });
        } else {
            this.props.startCall(this.getTargetUri(), { audio: true, video: false });
        }
    }

    handleVideoCall(event) {
        if (event) {
            event.preventDefault();
        }
        if (this.state.targetUri.endsWith(`@${config.defaultConferenceDomain}`)) {
            this.props.startConference(this.state.targetUri);
        } else {
            this.props.startCall(this.getTargetUri(), { audio: true, video: true });
        }
    }

    handleChat(event) {
        if (event) {
            event.preventDefault();
        }
        if (!this.state.targetUri.endsWith(`@${config.defaultConferenceDomain}`)) {
            this.props.startChat(this.getTargetUri());
        }
    }

    openCallMenu(event) {
        this.setState({ callMenuAnchor: event.currentTarget });
    }

    closeCallMenu() {
        this.setState({ callMenuAnchor: null });
    }

    handleStereoCall(video) {
        this.closeCallMenu();
        if (this.state.targetUri.endsWith(`@${config.defaultConferenceDomain}`)) {
            this.props.startConference(this.state.targetUri, {
                mediaConstraints: { audio: true, video: video },
                stereo: true
            });
        } else {
            this.props.startCall(this.getTargetUri(), { audio: true, video: video, stereo: true });
        }
    }

    showConferenceModal(event) {
        if (event) {
            event.preventDefault();
        }
        if (this.state.targetUri.length !== 0) {
            const uri = `${this.state.targetUri.split('@')[0].replace(/[\s()-]/g, '')}@${config.defaultConferenceDomain}`;
            this.handleConferenceCall(uri.toLowerCase());
        } else {
            this.setState({ showConferenceModal: true });
        }
    }

    handleConferenceCall(targetUri, extraOptions) {
        this.setState({ showConferenceModal: false });
        this.conference = '';
        if (targetUri) {
            this.props.startConference(targetUri, extraOptions);
        }
    }

    handleResize() {
        this.setState({ height: utils.getWindowHeight() - 50 });
    }

    async loadHintsDismissed() {
        const key = hintsKey(this.props.account);
        let dismissed = false;
        try {
            dismissed = Boolean(await storage.get(key));
        } catch (e) {
        }
        if (!this.unmounted && key === hintsKey(this.props.account)) {
            this.setState({ hintsDismissed: dismissed });
        }
    }

    async dismissHints() {
        this.setState({ hintsDismissed: true });
        try {
            await storage.set(hintsKey(this.props.account), true);
        } catch (e) {
        }
    }

    render() {
        const classes = clsx({
            'btn': true,
            'btn-round-big': true,
            'btn-success': this.state.targetUri.length !== 0,
            'btn-default': this.state.targetUri.length === 0
        });

        const stickyClasses = clsx({
            'sticky-wrapper': true,
            'sticky': this.state.sticky
        });

        const getUniqueContacts = (contactsMap) => {
            const allContacts = [];
            for (const list of contactsMap?.values() || []) {
                allContacts.push(...list);
            }
            return Array.from(new Set(allContacts));
        };

        const combinedHistory = [
            ...this.props.history,
            ...this.props.serverHistory.map(e => e.remoteParty),
            ...getUniqueContacts(this.context.addressbook?.contacts)
        ];

        const contactObjectSet = new Set(getUniqueContacts(this.context.addressbook?.contacts));

        const history = uniqueMixedArray(combinedHistory, contactObjectSet);

        const localHistoryItems = (this.props.history || [])
        .filter(uri => typeof uri === 'string')
        .slice(0, 9)
        .map(uri => {
            return {
                remoteParty: uri,
                displayName: '',
                local: true
            };
        });

        const sourceItems = config.useServerCallHistory
            ? this.props.serverHistory
            : localHistoryItems;

        const tileItems = sourceItems.filter(historyItem =>
            historyItem.remoteParty.startsWith(this.state.targetUri)
        );

        const defaultDomain = this.props.account.id.substring(this.props.account.id.indexOf('@') + 1);
        const testTargets = getTestTargets();
        const placeholders = getPlaceholders(defaultDomain, testTargets);
        const placeholder = placeholders[this.state.placeholderIdx % placeholders.length];
        const showHints = !this.state.hintsDismissed && testTargets.length > 0;

        return (
            <div>
                <div className="cover-container">
                    <div className="inner cover scroll" style={{ height: this.state.height }}>
                        <div className={stickyClasses} ref={this.stickyTopRef}>
                            <div className="form-dial">
                                <p className="lead">Enter the address you wish to call</p>
                                <URIInput
                                    defaultValue={this.state.targetUri}
                                    data={history}
                                    onChange={this.handleTargetChange}
                                    onSelect={this.handleTargetSelect}
                                    autoFocus={!/Mobi|Android/i.test(navigator.userAgent) || true}
                                    placeholder={placeholder}
                                />
                                <div className="form-group">
                                    <button aria-label="Start an audio call" title="Audio call" type="button" className={classes} disabled={this.state.targetUri.length === 0 || this.props.noConnection} onClick={this.handleAudioCall}><i className="fa fa-phone"></i></button>
                                    <button aria-label="Start a video call" title="Video call" type="button" className={classes} disabled={this.state.targetUri.length === 0 || this.props.noConnection} onClick={this.handleVideoCall}><i className="fa fa-video-camera"></i></button>
                                    {this.props.stereoEnabled &&
                                        <button aria-label="Start a stereo call" title="Stereo call" type="button" className={classes} disabled={this.state.targetUri.length === 0 || this.props.noConnection} onClick={this.openCallMenu}><i className="fa fa-headphones"></i></button>
                                    }
                                    <button aria-label="Start a chat" title="Chat" type="button" className={classes} disabled={this.state.targetUri.length === 0 || this.props.noConnection || this.state.targetUri.endsWith(`@${config.defaultConferenceDomain}`)} onClick={this.handleChat}><i className="fa fa-comments"></i></button>
                                    <button aria-label="Join a video conference" title="Join video conference" type="button" className="btn btn-primary btn-round-big" disabled={this.props.noConnection} onClick={this.showConferenceModal}><i className="fa fa-users"></i></button>
                                </div>
                            </div>
                        </div>
                        <Fade in={showHints} unmountOnExit>
                            <div className="alert alert-info center-block" style={{ minWidth: '30%',maxWidth: '60%', position: 'relative' }}>
                                <IconButton
                                    size="small"
                                    aria-label="Close"
                                    title="Don't show this again"
                                    onClick={this.dismissHints}
                                    style={{ position: 'absolute', top: 8, right: 8, color: 'inherit', opacity: 0.6 }}
                                >
                                    <CloseIcon style={{ fontSize: 20 }} />
                                </IconButton>
                                <strong>Not sure who to call?</strong> Try a test call:
                                <Box display="flex" justifyContent="center" flexWrap="wrap" mt={1.5} style={{ gap: 10 }}>
                                    {testTargets.map((target, idx) => (
                                        <Button
                                            key={target.uri}
                                            variant="contained"
                                            title={target.uri}
                                            onClick={() => this.handleTargetChange(target.uri)}
                                        >
                                            <i className={`fa ${ICONS[idx % ICONS.length]}`} style={{ marginRight: 8 }} /> {target.name || target.uri}
                                        </Button>
                                    ))}
                                </Box>
                            </div>
                        </Fade>
                        <div className="extra-shadow"></div>
                        <HistoryTileBox>
                            { tileItems.map((historyItem, idx) => (
                                <Grid item md={4} sm={6} xs={12} key={idx}>
                                    <InView threshold={0.01}>
                                        {({ inView, ref, entry }) => (
                                            <div
                                                ref={ref}
                                                className={inView ? 'card-visible animated bounceIn' : 'card-hidden'}
                                            >
                                                <HistoryCard
                                                    historyItem={historyItem}
                                                    setTargetUri={this.handleTargetChange}
                                                    startVideoCall={this.handleVideoCall}
                                                    startAudioCall={this.handleAudioCall}
                                                    startChat={this.handleChat}
                                                    noConnection={this.props.noConnection}
                                                    onReportAbuse={
                                                        utils.canReportUri(historyItem.remoteParty, this.props.account.id, config)
                                                            ? this.props.onReportAbuse
                                                            : undefined
                                                    }
                                                />
                                            </div>
                                        )}
                                    </InView>
                                </Grid>
                            )
                            )}
                        </HistoryTileBox>
                        <FooterBox
                            onReportAbuse={
                                    this.props.onReportAbuse
                            }
                        />
                    </div>
                </div>
                <ConferenceModal
                    show={this.state.showConferenceModal}
                    handleConferenceCall={this.handleConferenceCall}
                    conference={this.conference}
                />
                <Menu
                    anchorEl={this.state.callMenuAnchor}
                    open={Boolean(this.state.callMenuAnchor)}
                    onClose={this.closeCallMenu}
                    getContentAnchorEl={null}
                    anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
                    transformOrigin={{ vertical: 'top', horizontal: 'center' }}
                >
                    <MenuItem style={{ fontFamily: 'inherit', fontSize: 14 }} onClick={() => this.handleStereoCall(false)}>
                        <ListItemIcon style={{ minWidth: 28 }}><i className="fa fa-headphones fa-fw" /></ListItemIcon>
                        Stereo audio call (use a headset)
                    </MenuItem>
                    <MenuItem style={{ fontFamily: 'inherit', fontSize: 14 }} onClick={() => this.handleStereoCall(true)}>
                        <ListItemIcon style={{ minWidth: 28 }}><i className="fa fa-headphones fa-fw" /></ListItemIcon>
                        Video call with stereo audio
                    </MenuItem>
                </Menu>
            </div>
        );
    }
}

ReadyBox.propTypes = {
    account: PropTypes.object.isRequired,
    startCall: PropTypes.func.isRequired,
    startConference: PropTypes.func.isRequired,
    startChat: PropTypes.func.isRequired,
    missedTargetUri: PropTypes.string,
    history: PropTypes.array,
    serverHistory: PropTypes.array,
    noConnection: PropTypes.bool,
    stereoEnabled: PropTypes.bool,
    onReportAbuse: PropTypes.func
};


module.exports = ReadyBox;
