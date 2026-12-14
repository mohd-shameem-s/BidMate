(() => {
    const eye = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>';

    document.querySelectorAll('[data-password]').forEach(button => {
        const field = document.getElementById(button.dataset.password);

        function show(visible) {
            field.type = visible ? 'text' : 'password';

            button.setAttribute('aria-pressed', String(visible));

            button.setAttribute(
                'aria-label',
                visible ? 'Hide password' : 'Show password'
            );

            button.innerHTML =
                eye +
                (visible ? '<path d="M3 3l18 18"/>' : '') +
                '</svg>';
        }

        show(false);

        button.addEventListener(
            'click',
            () => show(field.type === 'password')
        );

        field.form?.addEventListener(
            'submit',
            () => show(false)
        );

        field.form?.addEventListener(
            'reset',
            () => show(false)
        );
    });
})();
