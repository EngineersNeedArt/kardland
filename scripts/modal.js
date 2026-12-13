// ------------------------------------------------------------------------- prepare_modal_window ()
// Returns an object with open () and close () functions for the modal.

prepare_modal_window = function (modalID, closeID)
{
	var modalElement = document.getElementById (modalID);
	var closeElement = document.getElementById (closeID);

	var open = function ()
	{
		modalElement.style.display = "block";
	};

	var close = function ()
	{
		modalElement.style.display = "none";
	};

	// Hide modal element when close element clicked.
	closeElement.onclick = close;

	// When the user clicks anywhere outside of the modal element, close it. (Added as a listener,
	// rather than assigned to window.onclick, so that more than one modal can be prepared.)
	window.addEventListener ('click', function (event)
	{
		if (event.target == modalElement)
		{
			close ();
		}
	}, false);

	return {open : open, close : close};
};
