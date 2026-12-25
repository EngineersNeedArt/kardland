// =================================================================================================
// Phone
// =================================================================================================

// Enlarges what is too small on a phone held upright: the logo and buttons in the corner, the ko-fi
// line and the dialogs. Shared by the games with that corner, which call these two functions from
// their size_the_card_table (); phone.css does the sizing.
//
// The game pages have no viewport <meta> tag, so a phone lays them out about 980 pixels wide and
// shrinks them to fit the screen: to well under half size when held upright, much less on its side,
// where nothing is enlarged (height is scarce there, and a larger corner would cost the cards room).

var largestPhoneScale = 2;

// The scale in use, 1 when nothing needs enlarging. Set by set_phone_scale_for_page_size ().
var phoneScale = 1;

// --------------------------------------------------------------- set_phone_scale_for_page_size ()
// Call first, before placing the field below the header, whose line of text this may enlarge.
//
// How much the page is shrunk is its width against the screen's: upright, the shorter side of the
// screen (when turned, some browsers report the screen's sides swapped and others don't). A desktop
// window taller than wide is no wider than its screen's shorter side, so nothing changes there.

function set_phone_scale_for_page_size (pageWidth, windowHeight) {
	"use strict";
	phoneScale = 1;

	if (windowHeight > pageWidth) {
		phoneScale = pageWidth / Math.min (window.screen.width, window.screen.height);
		phoneScale = Math.max (1, Math.min (largestPhoneScale, phoneScale));
	}

	document.documentElement.style.setProperty ('--phone-scale', phoneScale);
	document.documentElement.className = (phoneScale > 1) ? 'phone_upright' : '';
}

// ----------------------------------------------------------------------------- scale_the_corner ()
// Call once the field is placed, and before anything is measured against the buttons. The corner is
// enlarged only when the field takes the full width: beside it, a larger corner would run under the
// cards.

function scale_the_corner (isFullWidth) {
	"use strict";
	document.documentElement.style.setProperty ('--corner-scale', isFullWidth ? phoneScale : 1);
}
