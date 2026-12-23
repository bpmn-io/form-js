export const form = {
  type: 'default',
  components: [
    {
      type: 'page',
      label: 'Person',
      components: [
        {
          type: 'textfield',
          key: 'name',
        },
      ],
    },
    {
      type: 'actions',
      components: [
        {
          type: 'button',
          action: 'previous',
          label: 'Back',
        },
        {
          type: 'button',
          action: 'next',
          label: 'Next',
        },
        {
          type: 'button',
          action: 'submit',
          label: 'Submit',
        },
      ],
    },
  ],
};

export const errors = null;
