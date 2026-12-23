import React from 'react';
import { Helmet } from 'react-helmet-async';
import './TermsAndConditions.scss';

const TermsAndConditions = () => {
    return (
        <div className="terms-page">
            <Helmet>
                <title>Terms and Conditions | CollegeMap</title>
                <meta name="description" content="Review the Terms and Conditions governing your use of CollegeMap's website, tools, and services." />
                <link rel="canonical" href="https://collegemap.in/terms-and-conditions" />
            </Helmet>
            <div className="container">
                <h1>Terms and Conditions</h1>
                <p className="last-updated">Last updated: April 23, 2025</p>

                <section>
                    <p>
                        For the purpose of these Terms and Conditions, the terms "we", "us", and "our" refer to
                        <strong> CollegeMap</strong>, whose registered/operational office is located at PARSHWAJYOT CHS
                        SOCIETY, Raigarh, MH, Maharashtra 410206. The terms "you", "your", "user", and "visitor" refer to
                        any natural or legal person who is visiting our website and/or agrees to purchase from us.
                    </p>
                    <p>
                        Your use of the website and/or purchase from us is governed by the following Terms and
                        Conditions:
                    </p>
                </section>

                <section>
                    <ul>
                        <li>The content of the pages of this website is subject to change without notice.</li>
                        <li>
                            Neither we nor any third parties provide any warranty or guarantee as to the accuracy,
                            timeliness, performance, completeness, or suitability of the information and materials found
                            or offered on this website for any particular purpose. You acknowledge that such information
                            and materials may contain inaccuracies or errors, and we expressly exclude liability for any
                            such inaccuracies or errors to the fullest extent permitted by law.
                        </li>
                        <li>
                            Your use of any information or materials on our website and/or product pages is entirely at
                            your own risk, for which we shall not be liable. It is your responsibility to ensure that any
                            products, services, or information available through our website and/or product pages meet
                            your specific requirements.
                        </li>
                        <li>
                            Our website contains material which is owned by or licensed to us. This material includes,
                            but is not limited to, the design, layout, look, appearance, and graphics. Reproduction is
                            prohibited except in accordance with the copyright notice, which forms part of these terms
                            and conditions.
                        </li>
                        <li>
                            All trademarks reproduced on our website that are not the property of, or licensed to, the
                            operator are acknowledged on the website.
                        </li>
                        <li>
                            Unauthorized use of information provided by us shall give rise to a claim for damages and/or
                            be a criminal offense.
                        </li>
                        <li>
                            From time to time, our website may also include links to other websites. These links are
                            provided for your convenience to offer further information.
                        </li>
                        <li>
                            You may not create a link to our website from another website or document without
                            CollegeMap’s prior written consent.
                        </li>
                        <li>
                            Any dispute arising out of use of our website and/or purchase with us and/or any
                            engagement with us is subject to the laws of India.
                        </li>
                        <li>
                            We shall be under no liability whatsoever in respect of any loss or damage arising directly or
                            indirectly out of the decline of authorization for any transaction, on account of the cardholder
                            having exceeded the preset limit mutually agreed by us with our acquiring bank.
                        </li>
                    </ul>
                </section>
            </div>
        </div>
    );
};

export default TermsAndConditions;
