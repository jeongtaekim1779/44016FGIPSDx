namespace ARMCustomAPI.Models
{
    public class CompletenessDetailsRequest
    {
        public string config { get; set; }
        public string[] classificationName { get; set; }
        public string[] propertyUID { get; set; }
    }
}
