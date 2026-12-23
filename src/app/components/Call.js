'use strict';

const React = require('react');
const PropTypes = require('prop-types');
const assert = require('assert');
const debug = require('debug');

const { AddressbookContext } = require('../AddressbookProvider');
const AudioCallBox = require('./AudioCallBox');
const LocalMedia = require('./LocalMedia');
const VideoBox = require('./VideoBox');
const { default: ZrtpCallBanners } = require('./ZrtpCallBanners');
const { setCallCapture } = require('../utils');
const config = require('../config');
const { default: StereoSwitchModal } = require('./StereoSwitchModal');

const DEBUG = debug('blinkrtc:Call');


class Call extends React.Component {
    static contextType = AddressbookContext;

    constructor(props) {
        super(props);

        this.state = { audioOnly: this._deriveAudioOnly(this.props.currentCall), confirmStereo: false };

        this.onStereoChanged = this.onStereoChanged.bind(this);
        this.toggleStereo = this.toggleStereo.bind(this);

        // ES6 classes no longer autobind
        this.mediaPlaying = this.mediaPlaying.bind(this);
        this.callStateChanged = this.callStateChanged.bind(this);
        this.hangupCall = this.hangupCall.bind(this);
        this.onMediaUpdated = this.onMediaUpdated.bind(this);
        this.onUpdateRequest = this.onUpdateRequest.bind(this);
        this.onUpdateFailed = this.onUpdateFailed.bind(this);
        this.startVideoUpgrade = this.startVideoUpgrade.bind(this);
        this.onConfirm = this.onConfirm.bind(this);

        // If current call is available on mount we must have incoming
        if (this.props.currentCall != null && this.props.currentCall.state !== 'established') {
            this.props.currentCall.on('stateChanged', this.callStateChanged);
        }
        this._attachUpgradeHandlers(this.props.currentCall);
    }

    _deriveAudioOnly(call) {
        const stream = call != null ? call.getLocalStreams()[0] : null;
        if (stream) {
            return stream.getVideoTracks().length === 0;
        }
        return !this.props.localMedia || this.props.localMedia.getVideoTracks().length === 0;
    }

    _attachUpgradeHandlers(call) {
        if (call == null) {
            return;
        }
        call.removeListener('mediaUpdated', this.onMediaUpdated);
        call.removeListener('updateRequest', this.onUpdateRequest);
        call.removeListener('updateFailed', this.onUpdateFailed);
        call.removeListener('stereoChanged', this.onStereoChanged);
        call.on('mediaUpdated', this.onMediaUpdated);
        call.on('updateRequest', this.onUpdateRequest);
        call.on('updateFailed', this.onUpdateFailed);
        call.on('stereoChanged', this.onStereoChanged);
    }

    _detachUpgradeHandlers(call) {
        if (call == null) {
            return;
        }
        call.removeListener('mediaUpdated', this.onMediaUpdated);
        call.removeListener('updateRequest', this.onUpdateRequest);
        call.removeListener('updateFailed', this.onUpdateFailed);
        call.removeListener('stereoChanged', this.onStereoChanged);
    }

    componentWillUnmount() {
        this._detachUpgradeHandlers(this.props.currentCall);
        if (this.props.currentCall) {
            this.props.currentCall.removeListener('stateChanged', this.callStateChanged);
        }
    }

    componentDidUpdate(prevProps, prevState) {
        // Needed for switching to incoming call while in a call
        if (prevProps.currentCall != null && prevProps.currentCall != this.props.currentCall) {
            if (this.props.currentCall != null) {
                this.props.currentCall.on('stateChanged', this.callStateChanged);
            } else {
                prevProps.currentCall.removeListener('stateChanged', this.callStateChanged);
            }
        }
        if (prevProps.currentCall !== this.props.currentCall) {
            prevProps.currentCall?.removeListener('stateChanged', this.callStateChanged);
            this._detachUpgradeHandlers(prevProps.currentCall);
            this._attachUpgradeHandlers(this.props.currentCall);
        }
    }

    callStateChanged(oldState, newState, data) {
        if (newState === 'established') {
            const currentCall = this.props.currentCall;
            const remoteStream = currentCall.getRemoteStreams()[0];
            const remoteIsInactive = currentCall.remoteMediaDirections.video[0] === 'inactive';

            if (remoteStream && remoteIsInactive && !this.state.audioOnly) {
                DEBUG('Media type changed to audio');
                if (this.props.localMedia.getVideoTracks().length !== 0) {
                    currentCall.getLocalStreams()[0].getVideoTracks()[0].stop();
                }
                this.setState({ audioOnly: true });
            } else {
                this.forceUpdate();
            }
        } else if (newState === 'accepted') {
            if (this.state.audioOnly && this.props.localMedia.getVideoTracks().length !== 0) {
                this.setState({ audioOnly: false });
            } else {
                this.forceUpdate();
            }
        }
    }

    startCall() {
        if (this.props.targetUri.endsWith(`@${config.defaultConferenceDomain}`)) {
            return;
        }
        assert(this.props.currentCall === null, 'currentCall is not null');
        let options = { pcConfig: { iceServers: config.iceServers } };
        options.localStream = this.props.localMedia;
        options.stereo = this.props.stereo;
        let call = this.props.account.call(this.props.targetUri, options);
        this._requestedStereo = Boolean(this.props.stereo);
        call.on('stateChanged', this.callStateChanged);
        this._attachUpgradeHandlers(call);
    }

    answerCall() {
        if (this.props.targetUri.endsWith(`@${config.defaultConferenceDomain}`)) {
            return;
        }
        assert(this.props.currentCall !== null, 'currentCall is null');
        let options = { pcConfig: { iceServers: config.iceServers } };
        options.localStream = this.props.localMedia;
        this.props.currentCall.answer(options);
        this._attachUpgradeHandlers(this.props.currentCall);
    }

    onStereoChanged(stereo) {
        const call = this.props.currentCall;
        if (call) {
            setCallCapture(call, stereo, this.props.getPreferences())
                .catch((e) => DEBUG('Switching the microphone failed: %o', e));
        }
        if (this._requestedStereo && !stereo) {
            this.props.notificationCenter().postStereoNotification(
                'Stereo unavailable',
                'The other participant does not support stereo audio. The call will continue in mono.'
            );
        }
        this._requestedStereo = stereo;
        if (this.props.onStereoChanged) {
            this.props.onStereoChanged(stereo);
        }
        this.forceUpdate();     // the badge reads call.stereo
    }

    toggleStereo() {
        const call = this.props.currentCall;
        if (!call || (call.state !== 'established' && call.state !== 'accepted')) {
            return;
        }
        if (call.stereo) {
            this.applyStereo(false);
        } else {
            this.setState({ confirmStereo: true });
        }
    }

    applyStereo(enabled) {
        const call = this.props.currentCall;
        if (!call || typeof call.setStereo !== 'function') {
            return;
        }
        const run = () => {
            try {
                call.setStereo(enabled);
            } catch (e) {
                DEBUG('setStereo failed: %o', e);
                this._requestedStereo = Boolean(call.stereo);
                this.props.notificationCenter().postStereoNotification(
                    'Stereo switch failed',
                    `Could not switch to ${enabled ? 'stereo' : 'mono'}.`,
                    'warning'
                );
            }
        };
        this._requestedStereo = enabled;
        if (enabled) {
            run();      // the capture follows when the answer is in (onStereoChanged)
        } else {
            // mono: restore the microphone first, then renegotiate
            setCallCapture(call, false, this.props.getPreferences())
                .catch((e) => DEBUG('Restoring the microphone failed: %o', e))
                .then(run);
        }
    }

    onUpdateRequest(payload) {
        const call = this.props.currentCall;
        if (call == null || typeof call.answerUpdate !== 'function') {
            return;
        }
        const remoteHasVideo = payload && payload.remoteMediaDirections &&
            (payload.remoteMediaDirections.video || []).some(d => d && d !== 'inactive');

        const localStream = call.getLocalStreams()[0];
        const hasLocalVideo = Boolean(localStream) && localStream.getVideoTracks().length > 0;

        if (!remoteHasVideo || hasLocalVideo) {
            try { call.answerUpdate({}); } catch (e) { DEBUG('answerUpdate failed: %o', e); }
            return;
        }

        navigator.mediaDevices.getUserMedia({ audio: false, video: { width: { ideal: 1280 }, height: { ideal: 720 } } })
            .then((stream) => {
                stream.getVideoTracks().forEach((t) => { t.enabled = false; });
                try {
                    call.answerUpdate({ localStream: stream });
                    this.setState({ audioOnly: false });
                } catch (e) {
                    DEBUG('answerUpdate threw: %o', e);
                    stream.getTracks().forEach((t) => t.stop());
                    try { call.answerUpdate({}); } catch (e2) { /* ignore */ }
                }
            })
            .catch((error) => {
                DEBUG('getUserMedia for upgrade failed: %o', error);
                try { call.answerUpdate({}); } catch (e) { /* ignore */ }
                this.setState({ audioOnly: false });
            });
    }

    startVideoUpgrade() {
        const call = this.props.currentCall;
        if (call == null || typeof call.addVideo !== 'function') {
            return;
        }
        navigator.mediaDevices.getUserMedia({ audio: false, video: { width: { ideal: 1280 }, height: { ideal: 720 } }})
            .then((stream) => {
                try {
                    call.addVideo({ localStream: stream });
                } catch (e) {
                    DEBUG('addVideo threw: %o', e);
                    stream.getTracks().forEach((t) => t.stop());
                }
            })
            .catch((error) => {
                DEBUG('getUserMedia for upgrade failed: %o', error);
            });
    }

    onMediaUpdated(payload) {
        DEBUG('mediaUpdated: %o', payload);
        if (!payload) return;
        if (!payload.hasRemoteVideo && !payload.hasLocalVideo) {
            this.props.localMedia.getVideoTracks().forEach(t => this.props.localMedia.removeTrack(t));
            this.setState({ audioOnly: true });
        } else if (this.state.audioOnly) {
            this.setState({ audioOnly: false });
        } else {
            this.forceUpdate();
        }
    }

    onUpdateFailed(error) {
        DEBUG('Video upgrade failed: %o', error);
    }

    onConfirm(stream) {
        const call = this.props.currentCall;
        if (call == null || typeof call.answerUpdate !== 'function') {
            if (stream) {
                stream.getTracks().forEach((t) => t.stop());
            }
            return;
        }
        if (!stream) {
            return;
        }

        const existingVideoTrack = call.getLocalStreams()[0].getVideoTracks()[0];
        const isSameDevice = existingVideoTrack.label === stream.getVideoTracks()[0].label;

        if (isSameDevice) {
            existingVideoTrack.enabled = true;
            stream.getTracks().forEach((t) => t.stop());
            this.forceUpdate();
        } else {
            const newTrack = stream.getVideoTracks()[0].clone();
            call.replaceTrack(existingVideoTrack, newTrack, false, () => {
                this.forceUpdate();
            });
            stream.getTracks().forEach((t) => t.stop());
        }
    }

    hangupCall() {
        this.props.hangupCall();
    }

    mediaPlaying() {
        if (this.props.currentCall === null) {
            this.startCall();
        } else {
            this.answerCall();
        }
    }

    render() {
        let box;
        let contact;
        let inlineChat = this.props.inlineChat;
        if (this.props.currentCall !== null) {
            contact = this.context.lookup(this.props.currentCall.remoteIdentity);
            const domain = this.props.currentCall.remoteIdentity.uri.substring(this.props.currentCall.remoteIdentity.uri.indexOf('@') + 1);
            if (domain.startsWith('guest.')) {
                inlineChat = (function() { })();
            }
        } else {
            contact = this.context.lookup(this.props.targetUri);
        }

        if (this.props.localMedia !== null) {
            if (this.state.audioOnly) {
                box = (
                    <AudioCallBox
                        contact={contact}
                        hangupCall={this.hangupCall}
                        call={this.props.currentCall}
                        mediaPlaying={this.mediaPlaying}
                        startVideo={this.startVideoUpgrade}
                        escalateToConference={this.props.escalateToConference}
                        toggleChatInCall={this.props.toggleChatInCall}
                        inlineChat={inlineChat}
                        unreadMessages={this.props.unreadMessages}
                        notificationCenter={this.props.notificationCenter}
                        propagateKeyPress={this.props.propagateKeyPress}
                        remoteAudio={this.props.remoteAudio}
                        stereo={Boolean(this.props.currentCall && this.props.currentCall.stereo)}
                        switchStereo={this.props.stereoEnabled ? this.toggleStereo : null}
                    />
                );
            } else {
                if (this.props.currentCall != null &&
                    (this.props.currentCall.state === 'accepted' || this.props.currentCall.state === 'established')
                ) {
                    box = (
                        <VideoBox
                            contact={contact}
                            call={this.props.currentCall}
                            localMedia={this.props.localMedia}
                            shareScreen={this.props.shareScreen}
                            hangupCall={this.hangupCall}
                            escalateToConference={this.props.escalateToConference}
                            generatedVideoTrack={this.props.generatedVideoTrack}
                            toggleChatInCall={this.props.toggleChatInCall}
                            inlineChat={inlineChat}
                            unreadMessages={this.props.unreadMessages}
                            notificationCenter={this.props.notificationCenter}
                            propagateKeyPress={this.props.propagateKeyPress}
                            remoteAudio={this.props.remoteAudio}
                            stereo={Boolean(this.props.currentCall && this.props.currentCall.stereo)}
                            switchStereo={this.props.stereoEnabled ? this.toggleStereo : null}
                        />
                    );
                } else {
                    box = (
                        <LocalMedia
                            contact={contact}
                            localMedia={this.props.localMedia}
                            mediaPlaying={this.mediaPlaying}
                            hangupCall={this.hangupCall}
                            generatedVideoTrack={this.props.generatedVideoTrack}
                        />
                    );
                }
            }
        }
        return (
            <div>
                <ZrtpCallBanners call={this.props.currentCall} notificationCenter={this.props.notificationCenter} />
                <StereoSwitchModal
                    open={this.state.confirmStereo}
                    onCancel={() => this.setState({ confirmStereo: false })}
                    onConfirm={() => { this.setState({ confirmStereo: false }); this.applyStereo(true); }}
                />
                {box}
            </div>
        );
    }
}

Call.propTypes = {
    account: PropTypes.object.isRequired,
    hangupCall: PropTypes.func.isRequired,
    shareScreen: PropTypes.func.isRequired,
    currentCall: PropTypes.object,
    escalateToConference: PropTypes.func,
    localMedia: PropTypes.object,
    targetUri: PropTypes.string,
    generatedVideoTrack: PropTypes.bool,
    toggleChatInCall: PropTypes.func,
    inlineChat: PropTypes.object,
    notificationCenter: PropTypes.func,
    unreadMessages: PropTypes.object,
    propagateKeyPress: PropTypes.bool,
    remoteAudio: PropTypes.object,
    stereo: PropTypes.bool,
    stereoEnabled: PropTypes.bool,
    getPreferences: PropTypes.func,
    onStereoChanged: PropTypes.func
};


module.exports = Call;
