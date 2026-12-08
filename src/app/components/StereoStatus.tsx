import React from 'react';
import { makeStyles } from '@material-ui/core/styles';
import { SwapVert, ArrowDownward, ArrowUpward } from '@material-ui/icons';

const useStyles = makeStyles(() => ({
    root: {
        marginLeft: 4,
        marginRight: 4,
        whiteSpace: 'nowrap'
    },
    icon: {
        fontSize: '16px'
    },
    label: {
        display: 'inline-flex',
        alignItems: 'center',
        gap: 4,
        padding: '1px 6px',
        // marginLeft: 2,
        borderRadius: 3,
        backgroundColor: '#5cb85c',
        color: '#fff',
        fontSize: 11,
        fontWeight: 600,
        position: 'relative',
        top: '-2px'
    },
    thumb: {
        display: 'block',
        top: '5px',
        position: 'absolute',
        zIndex: 3,
        fontSize: '20px',
        right: '12px'
    }

}));

interface StereoStatusProps {
    stereoOut?: boolean;
    stereoIn?: boolean;
    className?: string;
    conference?: boolean;
    thumb: boolean;
}

export default function StereoStatus({
    stereoOut = false,
    stereoIn = false,
    className = '',
    conference = false,
    thumb = false
}: StereoStatusProps) {
    const classes = useStyles();

    if (!stereoOut && !stereoIn) {
        return null;
    }

    let title = '';
    let icon: React.ReactNode = null;
    if (stereoIn && !stereoOut) {
        title = 'Receiving stereo audio (RX)';
        icon = <ArrowDownward className={classes.icon} />;
    } else if (stereoOut && !stereoIn) {
        title = 'Sending stereo audio (TX)';
        icon = <ArrowUpward className={classes.icon} />;
    } else if (stereoIn && stereoOut) {
        title = 'Sending and receiving stereo audio (TX/RX)';
        icon = <SwapVert className={classes.icon} />;
    }
    let thumbClass;
    if (thumb) {
        thumbClass = classes.thumb;
    }
    return (
        <span
            className={`${classes.root} ${className} ${thumbClass}`}
            title={title}
        >
            <span className={classes.label}>
                Stereo
                {!conference && icon}
            </span>
        </span>
    );
}
