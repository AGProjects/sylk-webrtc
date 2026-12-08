import React from 'react';
import { makeStyles } from '@material-ui/core/styles';
import { Dialog, DialogTitle, DialogContent, DialogActions } from '@material-ui/core';
import { Alert } from '@material-ui/lab';

import { Button } from '../MaterialUIAsBootstrap';

const useStyles = makeStyles({
    title: {
        '&> h2': { fontSize: '20px', fontFamily: 'inherit' }
    },
    text: {
        fontFamily: 'inherit',
        fontSize: '14px',
        color: '#333',
        textAlign: 'left'
    }
});

interface StereoSwitchModalProps {
    open: boolean;
    onCancel: () => void;
    onConfirm: () => void;
}

const StereoSwitchModal: React.FC<StereoSwitchModalProps> = ({ open, onCancel, onConfirm }) => {
    const classes = useStyles();

    return (
        <Dialog
            open={open}
            onClose={onCancel}
            maxWidth="xs"
            fullWidth
            aria-labelledby="stereo-switch-title"
        >
            <DialogTitle id="stereo-switch-title" className={classes.title}>Switch to stereo?</DialogTitle>
            <DialogContent dividers>
                <Alert severity="warning" className={classes.text}>
                    Put on your headset first. Echo cancellation is off in stereo: with speakers, the other
                    party will hear themselves as echo.
                </Alert>
            </DialogContent>
            <DialogActions>
                <Button variant="outlined" onClick={onCancel}>Cancel</Button>
                <Button variant="contained" color="primary" autoFocus onClick={onConfirm}>
                    <i className="fa fa-headphones" />&nbsp;I wear a headset, switch
                </Button>
            </DialogActions>
        </Dialog>
    );
};

export default StereoSwitchModal;
