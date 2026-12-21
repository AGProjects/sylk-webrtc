'use strict';

const React = require('react');
const PropTypes = require('prop-types');
const { default: clsx } = require('clsx');
const { DateTime, Duration } = require('luxon');

const { makeStyles } = require('@material-ui/core/styles');
const { Card, CardActions, CardContent, Divider } = require('@material-ui/core');
const { Typography, IconButton: Button } = require('@material-ui/core');
const { Menu, MenuItem, ListItemIcon } = require('@material-ui/core');

const UserIcon = require('./UserIcon');
const { useAddressbook } = require('../AddressbookProvider');
const { useConfig } = require('../ConfigProvider')


const styles = makeStyles({
    card: {
        display: 'flex'
    },
    content: {
        flex: '1 0 auto',
        textAlign: 'left',
        maxWidth: 'calc( 100vw - 132px )',
        paddingBottom: 0
    },
    icon: {
        margin: 'auto'
    },
    column: {
        display: 'flex',
        flex: '1 1 auto',
        flexDirection: 'column',
        minWidth: 0
    },
    biggerFont: {
        fontSize: '1.1rem'
    },
    actions: {
        paddingTop: 4
    },
    iconSmall: {
        width: 40,
        height: 40,
        color: '#337ab7'
    },
    mainHeading: {
        color: props => props.historyItem.direction === 'received' && props.historyItem.duration === 0 ? '#a94442' : 'inherit'
    },
    separator: {
        width: 1,
        height: 24,
        margin: '0 4px',
        backgroundColor: 'rgba(0, 0, 0, 0.12)'
    },
    menuItem: {
        fontSize: '14px',
        fontFamily: 'inherit'
    }
});

const HistoryCard = (props) => {
    const classes = styles(props);
    const { lookup } = useAddressbook();
    const contact = lookup(props.historyItem.remoteParty || props.historyItem)
    const { defaultConferenceDomain, publicUrl } = useConfig();
    const [contextMenu, setContextMenu] = React.useState(null);

    const directionIcon = clsx({
        'fa': true,
        'rotate-minus-45': true,
        'fa-long-arrow-left': props.historyItem.direction === 'received',
        'fa-long-arrow-right': props.historyItem.direction === 'placed'
    });

    const startVideoCall = (e) => {
        e.stopPropagation();
        if (props.noConnection === false) {
            props.setTargetUri(props.historyItem.remoteParty);
            // We need to wait for targetURI
            setImmediate(() => {
                props.startVideoCall();
            });
        }
    }

    const startAudioCall = (e) => {
        e.stopPropagation();
        props.setTargetUri(props.historyItem.remoteParty);
        // We need to wait for targetURI
        setImmediate(() => {
            props.startAudioCall();
        })
    }

    const startChat = (e) => {
        e.stopPropagation();
        props.setTargetUri(props.historyItem.remoteParty);
        // We need to wait for targetURI
        setImmediate(() => {
            props.startChat();
        });
    }

    const raw = props.historyItem.duration;
    const seconds = raw == null || raw === '' ? NaN : Number(raw);

    let duration = Number.isFinite(seconds) && seconds >= 0
        ? Duration.fromObject({ seconds }).shiftTo('hours', 'minutes', 'seconds').toFormat('hh:mm:ss')
        : '';

    if (props.historyItem.direction === 'received' && props.historyItem.duration === 0) {
        duration = 'missed';
    }

    const isConference = contact.name.endsWith(`@${defaultConferenceDomain}`) || contact.defaultUri?.uri?.endsWith(`@${defaultConferenceDomain}`);
    const canReport = Boolean(props.onReportAbuse) && !isConference;
    const itemUri = contact.identity?.uri || props.historyItem.remoteParty;

    const openContextMenu = (e) => {
        if (!canReport) return;
        e.preventDefault();
        setContextMenu({ top: e.clientY, left: e.clientX });
    };

    const openMenuFromButton = (e) => {
        e.stopPropagation();
        const rect = e.currentTarget.getBoundingClientRect();
        setContextMenu({ top: rect.bottom, left: rect.left });
    };

    const closeMenu = () => setContextMenu(null);

    const reportAbuse = (e) => {
        e.stopPropagation();
        setContextMenu(null);
        props.onReportAbuse({
            reportedUser: contact
        });
    };

    const copyText = (text) => {
        closeMenu();
        navigator.clipboard?.writeText(text).catch(() => {});
    };

    const copyAddress = () => copyText(itemUri);

    const copyConferenceLink = () => {
        const room = itemUri.split('@')[0];
        copyText(`${publicUrl.replace(/\/$/, '')}/conference/${room}`);
    };

    const name = isConference ? `Conference: ${contact.name.replace(`@${defaultConferenceDomain}`, '')}` : contact.name;

    const { startTime, timezone } = props.historyItem;

    const parsed = startTime && timezone
        ? DateTime.fromFormat(`${startTime} ${timezone}`, "yyyy-MM-dd' 'HH:mm:ss z")
        : null;

    const date = parsed?.isValid ? parsed.toFormat('yyyy MM dd HH:mm:ss') : '';

    return (
        <React.Fragment>
            <Card
                className={classes.card}
                onClick={() => { props.setTargetUri(contact.identity.uri) }}
                onDoubleClick={startVideoCall}
                onContextMenu={openContextMenu}
            >
                <div className={classes.column}>
                    <CardContent className={classes.content}>
                        <Typography noWrap className={classes.mainHeading} variant="h5">{name} {duration && <span>({duration})</span>}</Typography>
                        <Typography className={classes.biggerFont} variant="subtitle1" color="textSecondary">
                            <strong><i className={directionIcon}></i></strong>&nbsp;{date}
                        </Typography>
                    </CardContent>
                    <CardActions className={classes.actions}>
                        <Button classes={{ root: classes.iconSmall }} disabled={props.noConnection} onClick={startAudioCall} title={`Audio call to ${name}`}>
                            <i className="fa fa-phone"></i>
                        </Button>
                        <Button classes={{ root: classes.iconSmall }} disabled={props.noConnection} onClick={startVideoCall} title={`Video call to ${name}`}>
                            <i className="fa fa-video-camera"></i>
                        </Button>
                        {!isConference &&
                            <Button classes={{ root: classes.iconSmall }} onClick={startChat} title={`Chat to ${name}`}>
                                <i className="fa fa-comments"></i>
                            </Button>
                        }
                        <span className={classes.separator} />
                        <Button
                            classes={{ root: classes.iconSmall }}
                            style={{ color: '#777' }}
                            onClick={openMenuFromButton}
                            title="More"
                        >
                            <i className="fa fa-ellipsis-h"></i>
                        </Button>
                    </CardActions>
                </div>
                <div className={classes.icon}>
                    <UserIcon contact={contact} card isConference={isConference} />
                </div>
            </Card>
            <Menu
                open={contextMenu !== null}
                onClose={closeMenu}
                anchorReference="anchorPosition"
                anchorPosition={contextMenu || undefined}
                getContentAnchorEl={null}
                transformOrigin={{ vertical: 'top', horizontal: 'left' }}
            >
                {isConference &&
                    <MenuItem className={classes.menuItem} onClick={copyConferenceLink}>
                        <ListItemIcon style={{ minWidth: '18px', marginRight: '8px' }}><i className="fa fa-link fa-fw"></i></ListItemIcon>
                        Copy conference link
                    </MenuItem>
                }
                {!isConference &&
                    <MenuItem className={classes.menuItem} onClick={copyAddress}>
                        <ListItemIcon style={{ minWidth: '18px', marginRight: '8px' }}><i className="fa fa-clipboard fa-fw"></i></ListItemIcon>
                        Copy address
                    </MenuItem>
                }
                {canReport &&
                    <Divider />
                }
                {canReport &&
                    <MenuItem className={classes.menuItem} style={{ color: '#a94442' }} onClick={reportAbuse}>
                        <ListItemIcon style={{ minWidth: '18px', marginRight: '8px', color: '#a94442' }}><i className="fa fa-flag fa-fw"></i></ListItemIcon>
                        Report abuse
                    </MenuItem>
                }
            </Menu>
        </React.Fragment>
    );
}

HistoryCard.propTypes = {
    historyItem: PropTypes.object,
    startAudioCall: PropTypes.func.isRequired,
    startVideoCall: PropTypes.func.isRequired,
    startChat: PropTypes.func.isRequired,
    setTargetUri: PropTypes.func.isRequired,
    noConnection: PropTypes.bool,
    onReportAbuse: PropTypes.func
};


module.exports = HistoryCard;
