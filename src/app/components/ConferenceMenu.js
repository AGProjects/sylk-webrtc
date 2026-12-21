'use strict';

const React          = require('react');
const PropTypes      = require('prop-types');
const { makeStyles } = require('@material-ui/core/styles');
const { Menu, MenuItem, ListItemIcon }   = require('@material-ui/core');

const { Dialog, DialogTitle, DialogContent, DialogContentText, DialogActions } = require('@material-ui/core');
const { Alert } = require('@material-ui/lab');
const { Button } = require('../MaterialUIAsBootstrap');


const styleSheet = makeStyles({
    item: {
        fontSize: '14px',
        color: '#333',
        minHeight: 0,
        lineHeight: '20px'
    },
    icon: {
        minWidth: '20px'
    },
    title: { '&> h2': { fontSize: '20px', fontFamily: 'inherit' } },
    text: { fontFamily: 'inherit', fontSize: '14px', color: '#333', textAlign: 'left' }
});

const ConferenceMenu = (props) => {
    const classes = styleSheet();
    const [confirmStereo, setConfirmStereo] = React.useState(false);
    const handleShortcut = (event) => {
        props.toggleShortcuts();
        props.close(event);
    };

    const handleDevices = (event) => {
        props.toggleDevices();
        props.close(event);
    };

    const handleStereo = (event) => {
        props.close(event);
        if (props.stereo) {
            props.switchStereo();       // back to mono: nothing to confirm
        } else {
            setConfirmStereo(true);
        }
    };

    const startStereo = () => {
        setConfirmStereo(false);
        props.switchStereo();
    };

    return (
        <div>
            <Menu
                id="conference-menu"
                anchorEl={props.anchor}
                open={props.show}
                onClose={props.close}
                elevation={0}
                anchorOrigin={{
                    vertical: 'bottom',
                    horizontal: 'right'
                }}
                transformOrigin={{
                    vertical: 'top',
                    horizontal: 'right'
                }}
                getContentAnchorEl={null}
            >
                <MenuItem onClick={handleShortcut} className={classes.item}>
                    <ListItemIcon className={classes.icon}><i className="fa fa-keyboard-o fa-fw" /></ListItemIcon> View shortcuts
                </MenuItem>
                <MenuItem onClick={handleDevices} className={classes.item}>
                    <ListItemIcon className={classes.icon}><i className="fa fa-random fa-fw" /></ListItemIcon> Switch Devices
                </MenuItem>
                {props.switchStereo &&
                    <MenuItem onClick={handleStereo} className={classes.item} title="Leaves the room and joins it again">
                        <ListItemIcon className={classes.icon}><i className="fa fa-headphones fa-fw" /></ListItemIcon>
                        {props.stereo ? ' Switch to mono' : ' Switch to stereo'}
                    </MenuItem>
                }
            </Menu>
            <Dialog open={confirmStereo} onClose={() => setConfirmStereo(false)} maxWidth="xs" fullWidth>
                <DialogTitle className={classes.title}>Switch to stereo?</DialogTitle>
                <DialogContent dividers>
                    <Alert severity="warning" className={classes.text}>
                        Put on your headset first. Echo cancellation is off in stereo: with speakers, the other
                        participants will hear themselves as echo.
                    </Alert>
                    <DialogContentText component="div" className={classes.text} style={{ marginTop: 12 }}>
                        You will leave the room and join it again in stereo.
                    </DialogContentText>
                </DialogContent>
                <DialogActions>
                    <Button variant="outlined" onClick={() => setConfirmStereo(false)}>Cancel</Button>
                    <Button variant="contained" color="primary" autoFocus onClick={startStereo}>
                        <i className="fa fa-headphones" />&nbsp;I wear a headset, switch
                    </Button>
                </DialogActions>
            </Dialog>
        </div>
    );
}

ConferenceMenu.propTypes = {
    show: PropTypes.bool.isRequired,
    close: PropTypes.func.isRequired,
    anchor: PropTypes.object,
    toggleShortcuts: PropTypes.func,
    toggleDevices: PropTypes.func,
    stereo: PropTypes.bool,
    switchStereo: PropTypes.func
};


module.exports = ConferenceMenu;
