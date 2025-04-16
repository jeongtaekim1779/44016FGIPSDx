namespace ARMCustomAPI.Services._5D
{
    public class _5DUtil
    {
        public static decimal ConvertStringToNumber(string value)
        {
            if (string.IsNullOrEmpty(value))
            {
                return 0;
            }

            // Remove commas from the string
            string cleanedStr = value.Replace(",", "");

            // Try to parse the cleaned string to a decimal
            if (decimal.TryParse(cleanedStr, out decimal num))
            {
                return num;
            }
            else
            {
                return 0;
            }
        }
    }
}
