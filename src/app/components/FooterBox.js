'use strict';

const React = require('react');
const PropTypes = require('prop-types');

const FooterBox = ({ onReportAbuse }) => {
    return (
        <div className="cover-container">
            <div className="footer">
                <div className="inner-small">
                    <p>
                        Copyright &copy; <a href="http://ag-projects.com" target="_blank" rel="noopener noreferrer">AG Projects</a>
                        {onReportAbuse &&
                            <React.Fragment>
                                {' \u00b7 '}
                                <a
                                    href="#"
                                    onClick={(e) => {
                                        e.preventDefault();
                                        onReportAbuse();
                                    }}
                                >
                                    Report abuse
                                </a>
                            </React.Fragment>
                        }
                    </p>
                </div>
            </div>
        </div>
    );
};

FooterBox.propTypes = {
    onReportAbuse: PropTypes.func
};

module.exports = FooterBox;
