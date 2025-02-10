using ARMCustomAPI.Data;
using ARMCustomAPI.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace ARMCustomAPI.Controllers
{
    [ApiController]
    [Route("[controller]")]
    public class ConsistencyDetailsController : ControllerBase
    {
        private readonly ILogger<ConsistencyDetailsController> _logger;
        private readonly ConsistencyDataService _consistencyDataService;

        public ConsistencyDetailsController(ILogger<ConsistencyDetailsController> logger, ConsistencyDataService consistencyDataService)
        {
            _logger = logger;
            _consistencyDataService = consistencyDataService;
        }

        [Authorize]
        [HttpGet]
        public async Task<ActionResult<List<FGIP_TAG_CONSISTENCY_SUMMARY>>> GetAllData()
        {
            var data = await _consistencyDataService.GetConsistencyDetails();
            return Ok(data);
        }

        [Authorize]
        [HttpGet("{config}/{discipline}")]
        public async Task<ActionResult<List<FGIP_TAG_CONSISTENCY_DETAILS>>> GetDataByConfigAndDiscipline(string config, string discipline)
        {
            if (string.IsNullOrEmpty(config) || string.IsNullOrEmpty(discipline))
            {
                return BadRequest("Config and Discipline parameters are required.");
            }

            var data = await _consistencyDataService.GetConsistencyDetailsByConfigAndDiscipline(config, discipline);
            return Ok(data);
        }
    }
}
