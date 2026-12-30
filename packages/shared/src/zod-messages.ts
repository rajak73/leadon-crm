// Plain-English defaults for checks a schema doesn't word itself. These messages reach users
// through the API's 422 `details` and the web forms; zod's own ("Too big: expected string to have
// <=60 characters") are written for developers. A message set in a schema always wins.

import { z } from 'zod';

z.config({
  customError: (issue) => {
    switch (issue.code) {
      case 'invalid_type':
        if (issue.input == null) return 'This field is required';
        if (Number.isNaN(issue.input)) return 'Enter a number';
        return issue.expected === 'int' ? 'Use a whole number' : undefined;
      case 'too_small':
        if (issue.origin === 'string')
          return Number(issue.minimum) <= 1
            ? 'This field is required'
            : `Must be at least ${String(issue.minimum)} characters`;
        if (issue.origin === 'array') return `Add at least ${String(issue.minimum)}`;
        return `Must be ${String(issue.minimum)} or more`;
      case 'too_big':
        if (issue.origin === 'string')
          return `Must be ${String(issue.maximum)} characters or fewer`;
        if (issue.origin === 'array') return `Add no more than ${String(issue.maximum)}`;
        return `Must be ${String(issue.maximum)} or less`;
      case 'not_multiple_of':
        return 'Use a whole number';
      case 'invalid_value':
        return 'Choose an option';
      default:
        return undefined;
    }
  },
});
