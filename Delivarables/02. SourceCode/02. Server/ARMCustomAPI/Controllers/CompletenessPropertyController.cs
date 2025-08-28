using ARMCustomAPI.Data;
using ARMCustomAPI.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Microsoft.IdentityModel.Tokens;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace ARMCustomAPI.Controllers
{
    [ApiController]
    [Route("[controller]")]
    public class CompletenessPropertyController : ControllerBase
    {
        private readonly ILogger<CompletenessSummaryController> _logger;
        private readonly CompletenessDataService _completenessDataService;

        public CompletenessPropertyController(ILogger<CompletenessSummaryController> logger, CompletenessDataService completenessDataService)
        {
            _logger = logger;
            _completenessDataService = completenessDataService;
        }

        [Authorize]
        [HttpGet]
        public async Task<ActionResult<List<FGIP_TAG_COMPLETENESS_PROPERTY>>> GetPropertyData([FromQuery] string? mandatory)
        {
            if (mandatory == "Y")
            {
                var data = await _completenessDataService.GetMandatoryProperty();
                return Ok(data);
            }
            else
            {
                var data = await _completenessDataService.GetAllProperty();
                return Ok(data);
            }
        }
    }
}
