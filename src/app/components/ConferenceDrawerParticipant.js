'use strict';

const React             = require('react');
const useState          = React.useState;
const useEffect         = React.useEffect;
const useMemo           = React.useMemo;
const PropTypes         = require('prop-types');
const ReactBootstrap    = require('react-bootstrap');
const Label             = ReactBootstrap.Label;
const Media             = ReactBootstrap.Media;
const ButtonGroup       = ReactBootstrap.ButtonGroup;
const hark              = require('hark');

const { Tooltip } = require('../MaterialUIAsBootstrap');

const UserIcon    = require('./UserIcon');
const HandIcon    = require('./HandIcon');
const CallQuality = require('./CallQuality');
const { SpeakerGroup } = require('@material-ui/icons');

const { useAddressbook } = require('../AddressbookProvider');


const ConferenceDrawerParticipant = (props) => {
    let [active, setActive] = useState(false);
    const stream = props.participant.streams?.[0];
    const hasAudio = !!stream && stream.getAudioTracks().length > 0;
    const uri = props.participant.identity?.uri;
    const isSip = props.participant.type === 'sip';

    // always points at the latest participant object without being a dependency
    const participantRef = React.useRef(props.participant);
    participantRef.current = props.participant;

    const ab = useAddressbook();

    const contact = !props.isLocal ? ab.lookup(props.participant.identity) : undefined;

    const prev = React.useRef({});
    useEffect(() => {
        if (!props.enableSpeakingIndication) return;

        if (hasAudio) {
            const speechEvents = hark(stream, { interval: 150, play: false });
            speechEvents.on('speaking', () => setActive(true));
            speechEvents.on('stopped_speaking', () => setActive(false));
            return () => {
                speechEvents.stop();
                setActive(false);
            };
        } else if (isSip) {
            const p = participantRef.current;
            const onLevel = (level) => setActive(level > 0.1);
            p.on('audioLevelChanged', onLevel);

            return () => {
                p.off('audioLevelChanged', onLevel);
                setActive(false);
            };
        }
    }, [props.enableSpeakingIndication, stream, hasAudio, isSip, uri]);
    let tag = [];
    let callQuality;
    let stereo = props.stats?.lastData?.data?.audio?.inbound?.[0]?.askedStereo ?? false;
    if (props.isLocal) {
        stereo = Boolean(props.stats?.lastData?.data?.audio?.outbound?.[0]?.sendsStereo);
        tag.push(<Label bsStyle="primary" key="myself"      style={{ position: 'relative', top: 2, marginLeft: 6 }}>Myself</Label>);
    } else {
        if (props.stats?.packetLossData) {
            callQuality = (<CallQuality videoData={props.stats.packetLossData} inbound />);
        }
    }

    if (stereo) {
        tag.unshift(
            <i style={{
                display: 'inline-flex',
                alignItems: 'center',
                verticalAlign: 'middle',
                marginLeft: 4
            }} key="stereo">
                {props.isLocal
                    ? <i className="fa fa-headphones" style={{ fontSize: 16 }} title="You are sending stereo" />
                    : <SpeakerGroup style={{ fontSize: 18 }} titleAccess="Sending stereo" />}
            </i>
        );
    }

    const displayName = contact?.name
        || props.participant.identity.displayName
        || props.participant.identity.uri;

    const direction = props.isLocal ? 'outbound' : 'inbound';
    const data = props.stats?.lastData?.data;
    const audio = data?.audio?.[direction]?.[0];
    const video = data?.video?.[direction]?.[0];

    const formatCodec = (c) => (c ? String(c).replace(/^(audio|video)\//i, '') : null);
    const formatKbps = (bps) => (bps ? `${Math.round(bps / 1000)} kbps` : null);

    const audioInfo = [
        formatCodec(audio?.mimeType),
        audio?.clockRate ? `${audio.clockRate / 1000} kHz` : null,
        formatKbps(audio?.bitrate)
    ].filter(Boolean).join(' · ');


    const formatBitrate = (bps) => {
        if (!bps) return null;
        return bps >= 1e6 ? `${(bps / 1e6).toFixed(1)} Mbps` : `${Math.round(bps / 1000)} kbps`;
    };

    const videoInfo = [
        formatCodec(video?.mimeType),
        video?.frameWidth && video?.frameHeight ? `${video.frameWidth}x${video.frameHeight}` : null,
        video?.framesPerSecond ? `${Math.round(video.framesPerSecond)} fps` : null,
        formatBitrate(video?.bitrate)
    ].filter(Boolean).join(' · ');

    const limited = video?.qualityLimitationReason && video.qualityLimitationReason !== 'none'
        ? `limited by ${video.qualityLimitationReason}`
        : null;

    const tooltip = useMemo(() => {
        if (!audioInfo && !videoInfo) return '';

        return (
            <div style={{ lineHeight: 1.4, textAlign: 'left' }}>
                <strong>{displayName}</strong>
                {audioInfo && <div>Audio: {audioInfo}</div>}
                {videoInfo && <div>Video: {videoInfo}</div>}
                {limited && <div style={{ color: '#f0ad4e' }}>{limited}</div>}
            </div>
        );
    }, [displayName, audioInfo, videoInfo, limited]);


    return (
        <Tooltip
            title={tooltip}
            // placement="bottom-start"
            enterDelay={400}
        ><div>


                <Media className="text-left" style={{ display: 'flex', alignItems: 'center' }}>
                    <Media.Left>
                        <UserIcon identity={props.participant.identity} active={active} small={true} contact={contact} lookup={false}/>
                    </Media.Left>
                    <Media.Body
                        style={{ flex: '1 1 auto', width: 'auto', minWidth: 0, overflow: 'hidden' }}>
                        <Media.Heading
                            style={{ margin: 0, display: 'flex', alignItems: 'center' }}>
                            <span
                                style={{
                                    flex: '0 1 auto',
                                    minWidth: 0,
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis',
                                    whiteSpace: 'nowrap'
                                }}
                            >
                                {displayName}</span>
                            {callQuality && <span style={{ flex: '0 0 auto', marginLeft: 6 }}>{callQuality}</span>}
                        </Media.Heading>
                    </Media.Body>
                    <Media.Right  style={{ display: 'flex', alignItems: 'center', paddingLeft: 10 }}>
                        <HandIcon
                            raisedHand={props.raisedHand}
                            handleHandSelected={() => props.handleHandSelected(props.participant)}
                            disableHandToggle={props.disableHandToggle}
                            drawer
                        />
                        {tag}
                    </Media.Right>
                </Media>
            </div>
        </Tooltip>
    );

}

ConferenceDrawerParticipant.propTypes = {
    participant: PropTypes.object.isRequired,
    raisedHand: PropTypes.number.isRequired,
    handleHandSelected: PropTypes.func.isRequired,
    disableHandToggle: PropTypes.bool,
    isLocal: PropTypes.bool,
    enableSpeakingIndication: PropTypes.bool,
    stats: PropTypes.object
};


module.exports = ConferenceDrawerParticipant;
